import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { creditWallet } from '../../../middlewares/walletHandler.js';
import { ERROR_MESSAGES } from '../../../shared/constants/errorMessages.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { getParam } from '../../../shared/utils/request.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import { productRepository } from '../products/product.repository.js';
import { orderRepository } from './order.repository.js';
import type { OrderSearchQuery, ReturnOrderBody } from './order.types.js';
import Coupon from '../../admin modules/coupon/coupon.model.js';

interface CouponLike {
  minPurchase: number;
  discount: number;
  maxDiscount: number | null;
}

const safeNumber = (val: unknown): number => {
  const num = Number(val);
  return Number.isFinite(num) ? num : 0;
};

const calculateDiscount = (amount: number, coupon: CouponLike | null): number => {
  if (!coupon) return 0;
  if (amount < coupon.minPurchase) return 0;

  let discountAmount = Math.floor((amount * coupon.discount) / 100);

  if (coupon.maxDiscount !== null && discountAmount > coupon.maxDiscount) {
    discountAmount = coupon.maxDiscount;
  }

  return discountAmount;
};

export const getOrderDetailsPage = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = getParam(req.params.orderId);
    if (!orderId) {
      sendApiResponse(res, 'notFound', undefined, HttpStatus.NOT_FOUND);
      return;
    }

    const order = await orderRepository.findByOrderIdPopulatedLean(orderId);
    if (!order) {
      sendApiResponse(res, 'notFound', undefined, HttpStatus.NOT_FOUND);
      return;
    }

    const orderView = {
      ...order,
      items: order.items.map((item) => ({
        ...item,
        canCancel: item.status === 'ordered' || item.status === 'shipped',
        canReturn: item.status === 'delivered',
      })),
    };

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');

    let isInvoiceAvailable = false;
    const allItemsCancelled = order.items.every((item) => item.status === 'cancelled');

    if (!allItemsCancelled) {
      if (order.paymentMethod === 'COD') {
        isInvoiceAvailable = order.items.some((item) => item.status === 'delivered');
      } else {
        isInvoiceAvailable = true;
      }
    }

    let canCancelIndividually = true;

    if (order.couponCode) {
      const coupon = (await Coupon.findOne({ code: order.couponCode })) as CouponLike | null;

      if (coupon) {
        const activeSubtotal = order.items
          .filter((i) => !['cancelled', 'returned'].includes(i.status))
          .reduce((sum, i) => sum + safeNumber(i.finalAmount), 0);

        if (activeSubtotal < coupon.minPurchase) {
          canCancelIndividually = false;
        }
      }
    }

    const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
    const isRetryEligible =
      order.paymentStatus === 'failed' &&
      order.status !== 'cancelled' &&
      Date.now() - new Date(order.createdAt ?? 0).getTime() <= SEVEN_DAYS;

    sendApiResponse(res, 'orderDetails', {
      order: orderView,
      selectedAddress: order.address,
      isInvoiceAvailable,
      canCancelIndividually,
      isRetryEligible,
    });
  } catch (err) {
    console.error('Order Details Error:', err);
    sendApiResponse(res, 'notFound', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const cancelOrderItem = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = getParam(req.params.orderId);
    const itemId = getParam(req.params.itemId);
    if (!orderId || !itemId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Invalid parameters' });
      return;
    }

    const order = await orderRepository.findByOrderId(orderId);
    if (!order) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: 'Order not found',
      });
      return;
    }

    const item = order.items.id(itemId);
    if (!item) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: 'Item not found',
      });
      return;
    }

    if (!['ordered', 'shipped'].includes(item.status)) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Item cannot be cancelled at this stage',
      });
      return;
    }

    const activeItems = order.items.filter(
      (i) => !['cancelled', 'returned'].includes(i.status),
    );

    const subtotalBefore = activeItems.reduce(
      (sum, i) => sum + safeNumber(i.subtotal),
      0,
    );

    const itemBaseAmount = safeNumber(item.subtotal);
    const subtotalAfter = subtotalBefore - itemBaseAmount;

    if (order.couponCode) {
      const coupon = (await Coupon.findOne({ code: order.couponCode })) as CouponLike | null;

      if (
        coupon &&
        subtotalAfter < coupon.minPurchase &&
        activeItems.length > 1
      ) {
        res.status(HttpStatus.BAD_REQUEST).json({
          success: false,
          reason: 'COUPON_MIN_BREAK',
          message:
            'This item cannot be cancelled individually due to coupon conditions. Please cancel the full order.',
        });
        return;
      }
    }

    const discountBefore = safeNumber(order.discount);
    let discountAfter = discountBefore;

    if (order.couponCode) {
      const coupon = (await Coupon.findOne({ code: order.couponCode })) as CouponLike | null;
      if (coupon) {
        discountAfter = calculateDiscount(subtotalAfter, coupon);
      }
    }

    const discountDifference = Math.max(
      discountBefore - safeNumber(discountAfter),
      0,
    );

    await productRepository.incrementStock(item.product, item.quantity);

    item.status = 'cancelled';
    item.cancelledAt = new Date();

    const remainingItems = activeItems.filter(
      (i) => i._id?.toString() !== itemId,
    );

    const isLastItem = remainingItems.length === 0;
    let shippingRefund = 0;

    if (isLastItem && (item.status as string) !== 'delivered') {
      shippingRefund = safeNumber(order.shippingCharge);
    }

    const couponBrokenByThisCancellation =
      Boolean(order.couponCode) && discountBefore > 0 && discountAfter === 0;

    let refundAmount: number;
    if (isLastItem) {
      refundAmount = itemBaseAmount - discountBefore + shippingRefund;
    } else if (couponBrokenByThisCancellation) {
      refundAmount = Math.max(itemBaseAmount - discountDifference, 0);
    } else {
      refundAmount = itemBaseAmount;
    }

    order.discount = safeNumber(discountAfter);
    order.payableAmount = Math.max(
      safeNumber(order.payableAmount) - refundAmount,
      0,
    );

    if (isLastItem) {
      order.discount = 0;
      order.shippingCharge = 0;
    }

    order.status = remainingItems.length === 0 ? 'cancelled' : 'partially_cancelled';
    await order.save();

    if (['Razorpay', 'WALLET'].includes(order.paymentMethod)) {
      await creditWallet({
        userId: order.user,
        amount: refundAmount,
        note: 'Refund after item cancellation (coupon adjusted)',
        orderId: order.orderId.toString(),
        paymentId: order.paymentId ?? null,
        source: 'cancel_refund',
      });
    }

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Item cancelled successfully',
    });
  } catch (err) {
    console.error('Cancel Order Error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

export const cancelFullOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = getParam(req.params.orderId);
    if (!orderId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Order ID is required' });
      return;
    }

    const order = await orderRepository.findByOrderId(orderId);
    if (!order) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: 'Order not found',
      });
      return;
    }

    if (order.status === 'cancelled') {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: 'Order is already cancelled',
      });
      return;
    }

    if (!order.couponCode) {
      res.status(HttpStatus.FORBIDDEN).json({
        success: false,
        message: 'Full order cancellation is allowed only for coupon orders',
      });
      return;
    }

    const refundAmount = safeNumber(order.payableAmount ?? order.finalPayable);

    for (const item of order.items) {
      if (!['cancelled', 'returned'].includes(item.status)) {
        item.status = 'cancelled';
        item.cancelledAt = new Date();

        const itemAmount = safeNumber(item.finalAmount || item.subtotal);
        item.refundAmount = itemAmount;

        await productRepository.incrementStock(item.product, item.quantity);
      }
    }

    order.discount = 0;
    order.payableAmount = 0;
    order.status = 'cancelled';

    await order.save();

    if (['Razorpay', 'WALLET'].includes(order.paymentMethod)) {
      await creditWallet({
        userId: order.user,
        amount: refundAmount,
        note: 'Full order cancellation refund',
        orderId: order.orderId.toString(),
        paymentId: order.paymentId ?? null,
        source: 'full_order_cancel',
      });
    }

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Order cancelled successfully',
    });
  } catch (err) {
    console.error('Full Order Cancel Error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

export const returnOrderItem = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = getParam(req.params.orderId);
    const itemId = getParam(req.params.itemId);
    const { returnReason } = req.body as Partial<ReturnOrderBody>;

    if (!orderId || !itemId) {
      sendApiResponse(res, 'notFound', undefined, HttpStatus.NOT_FOUND);
      return;
    }

    const order = await orderRepository.findByOrderId(orderId);
    if (!order) {
      sendApiResponse(res, 'notFound', undefined, HttpStatus.NOT_FOUND);
      return;
    }

    const item = order.items.id(itemId);
    if (!item || item.status !== 'delivered') {
      sendApiResponse(res, 'notFound', undefined, HttpStatus.NOT_FOUND);
      return;
    }

    if (item.returnStatus !== 'none') {
      sendApiRedirect(req, res, `/orders/${orderId}`, HttpStatus.BAD_REQUEST);
      return;
    }

    item.returnStatus = 'requested';
    if (returnReason) {
      item.returnReason = returnReason;
    }

    await order.save();
    sendApiRedirect(req, res, `/orders/${orderId}`);
  } catch (err) {
    console.log('Return Item Error:', err);
    sendApiResponse(res, 'notFound', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

interface StatusBadgeMeta {
  label: string;
  textColor: string;
  bgColor: string;
}

const formatInvoiceCurrency = (amount: number): string =>
  `Rs. ${safeNumber(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getInvoiceItemStatusMeta = (status: string): StatusBadgeMeta => {
  switch (status) {
    case 'ordered':
    case 'placed':
      return { label: 'Order Placed', textColor: '#1D4ED8', bgColor: '#DBEAFE' };
    case 'shipped':
      return { label: 'Shipped', textColor: '#6D28D9', bgColor: '#EDE9FE' };
    case 'delivered':
      return { label: 'Delivered', textColor: '#15803D', bgColor: '#DCFCE7' };
    case 'returned':
      return { label: 'Returned', textColor: '#B45309', bgColor: '#FEF3C7' };
    case 'cancelled':
      return { label: 'Cancelled', textColor: '#B91C1C', bgColor: '#FEE2E2' };
    default:
      return { label: 'Processing', textColor: '#475569', bgColor: '#F1F5F9' };
  }
};

const deriveInvoiceOrderStatusMeta = (
  orderStatus: string,
  items: Array<{ status: string }>,
): { badge: StatusBadgeMeta; stepIndex: number; isTerminalNegative: boolean } => {
  const statuses = items.map((item) => item.status);
  const activeStatuses = statuses.filter((s) => !['cancelled', 'returned'].includes(s));

  if (orderStatus === 'cancelled' || (statuses.length > 0 && statuses.every((s) => s === 'cancelled'))) {
    return {
      badge: { label: 'Cancelled', textColor: '#B91C1C', bgColor: '#FEE2E2' },
      stepIndex: 0,
      isTerminalNegative: true,
    };
  }

  if (statuses.length > 0 && statuses.every((s) => s === 'returned')) {
    return {
      badge: { label: 'Returned', textColor: '#B45309', bgColor: '#FEF3C7' },
      stepIndex: 3,
      isTerminalNegative: true,
    };
  }

  if (
    orderStatus === 'completed' ||
    (activeStatuses.length > 0 && activeStatuses.every((s) => s === 'delivered'))
  ) {
    return {
      badge: { label: 'Delivered', textColor: '#15803D', bgColor: '#DCFCE7' },
      stepIndex: 3,
      isTerminalNegative: false,
    };
  }

  if (activeStatuses.some((s) => s === 'delivered')) {
    return {
      badge: { label: 'Partially Delivered', textColor: '#0F766E', bgColor: '#CCFBF1' },
      stepIndex: 3,
      isTerminalNegative: false,
    };
  }

  if (activeStatuses.length > 0 && activeStatuses.every((s) => s === 'shipped')) {
    return {
      badge: { label: 'Shipped', textColor: '#6D28D9', bgColor: '#EDE9FE' },
      stepIndex: 2,
      isTerminalNegative: false,
    };
  }

  if (activeStatuses.some((s) => s === 'shipped')) {
    return {
      badge: { label: 'Partially Shipped', textColor: '#6D28D9', bgColor: '#EDE9FE' },
      stepIndex: 2,
      isTerminalNegative: false,
    };
  }

  if (orderStatus === 'partially_cancelled') {
    return {
      badge: { label: 'Partially Cancelled', textColor: '#B45309', bgColor: '#FEF3C7' },
      stepIndex: 1,
      isTerminalNegative: false,
    };
  }

  return {
    badge: { label: 'Order Placed', textColor: '#1D4ED8', bgColor: '#DBEAFE' },
    stepIndex: 1,
    isTerminalNegative: false,
  };
};

export const downloadInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = getParam(req.params.orderId);
    if (!orderId) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: ERROR_MESSAGES.ORDER.NOT_FOUND,
      });
      return;
    }

    const order = await orderRepository.findByOrderIdLean(orderId);
    if (!order) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: ERROR_MESSAGES.ORDER.NOT_FOUND,
      });
      return;
    }

    const allItemsCancelled = order.items.every((item) => item.status === 'cancelled');

    if (order.status === 'cancelled' || allItemsCancelled) {
      res.status(HttpStatus.FORBIDDEN).json({
        success: false,
        message: 'Invoice not available for cancelled orders',
      });
      return;
    }

    const isInvoiceAvailable =
      order.paymentMethod === 'COD'
        ? order.items.some((item) => item.status === 'delivered')
        : true;

    if (!isInvoiceAvailable) {
      res.status(HttpStatus.FORBIDDEN).json({
        success: false,
        message: 'Invoice is available only after delivery',
      });
      return;
    }

    const invoiceName = `invoice-${orderId}.pdf`;
    const invoiceDir = 'invoices';
    const invoicePath = path.join(invoiceDir, invoiceName);

    if (!fs.existsSync(invoiceDir)) {
      fs.mkdirSync(invoiceDir);
    }

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const pageWidth = doc.page.width;
    const contentLeft = 40;
    const contentWidth = pageWidth - 80;
    const contentRight = contentLeft + contentWidth;

    const palette = {
      navy: '#1E293B',
      accent: '#4F46E5',
      textDark: '#0F172A',
      textMuted: '#475569',
      textLight: '#64748B',
      border: '#CBD5E1',
      divider: '#E2E8F0',
      surface: '#F8FAFC',
      accentSoft: '#EEF2FF',
    };

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${invoiceName}"`);

    doc.pipe(fs.createWriteStream(invoicePath));
    doc.pipe(res);

    // Header Banner
    doc.rect(0, 0, pageWidth, 88).fill(palette.navy);
    doc.rect(0, 88, pageWidth, 3).fill(palette.accent);

    const logoPath = path.join('public', 'images', 'logo2.png');
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, contentLeft, 20, { height: 46 });
      doc.font('Helvetica-Bold').fontSize(20).fillColor('#FFFFFF').text('READNEST', 98, 25);
      doc.font('Helvetica').fontSize(9.5).fillColor('#CBD5E1').text('Digital Book Store', 98, 49);
    } else {
      doc.roundedRect(contentLeft, 22, 42, 42, 8).fill(palette.accent);
      doc.font('Helvetica-Bold').fontSize(16).fillColor('#FFFFFF').text('RN', contentLeft, 35, {
        width: 42,
        align: 'center',
      });
      doc.font('Helvetica-Bold').fontSize(20).fillColor('#FFFFFF').text('READNEST', 94, 25);
      doc.font('Helvetica').fontSize(9.5).fillColor('#CBD5E1').text('Digital Book Store', 94, 49);
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(20)
      .fillColor('#FFFFFF')
      .text('INVOICE', contentLeft, 24, { width: contentWidth, align: 'right' });
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#CBD5E1')
      .text(`Invoice No: INV-${order.orderId}`, contentLeft, 49, {
        width: contentWidth,
        align: 'right',
      });

    // Meta Cards (Delivery Address + Order Details)
    const metaY = 108;
    const gap = 14;
    const leftCardWidth = 256;
    const rightCardWidth = contentWidth - leftCardWidth - gap;
    const rightCardX = contentLeft + leftCardWidth + gap;

    const a = order.address;
    const addressLines = a
      ? [
          a.addressLabel || 'Shipping Address',
          [a.houseName, a.street].filter(Boolean).join(', '),
          [a.city || a.district, a.state].filter(Boolean).join(', ') +
            (a.pincode ? ` - ${a.pincode}` : ''),
          a.phone ? `Phone: ${a.phone}` : '',
        ].filter(Boolean)
      : ['No delivery address recorded'];
    const addressText = addressLines.join('\n');

    doc.font('Helvetica').fontSize(9.5);
    const addrTextHeight = doc.heightOfString(addressText, {
      width: leftCardWidth - 24,
      lineGap: 3,
    });
    const metaHeight = Math.max(addrTextHeight + 48, 126);

    // Left Card
    doc
      .roundedRect(contentLeft, metaY, leftCardWidth, metaHeight, 6)
      .fillAndStroke('#FFFFFF', palette.border);
    doc.rect(contentLeft, metaY, leftCardWidth, 24).fill(palette.surface);
    doc
      .moveTo(contentLeft, metaY + 24)
      .lineTo(contentLeft + leftCardWidth, metaY + 24)
      .strokeColor(palette.divider)
      .lineWidth(1)
      .stroke();
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(palette.textLight)
      .text('DELIVERY ADDRESS', contentLeft + 12, metaY + 8);
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor(palette.textDark)
      .text(addressText, contentLeft + 12, metaY + 34, {
        width: leftCardWidth - 24,
        lineGap: 3,
      });

    // Right Card
    doc
      .roundedRect(rightCardX, metaY, rightCardWidth, metaHeight, 6)
      .fillAndStroke('#FFFFFF', palette.border);
    doc.rect(rightCardX, metaY, rightCardWidth, 24).fill(palette.surface);
    doc
      .moveTo(rightCardX, metaY + 24)
      .lineTo(rightCardX + rightCardWidth, metaY + 24)
      .strokeColor(palette.divider)
      .lineWidth(1)
      .stroke();
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(palette.textLight)
      .text('ORDER DETAILS', rightCardX + 12, metaY + 8);

    const formattedDate = new Date(order.createdAt ?? Date.now()).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const paymentStatusText =
      order.paymentStatus === 'paid'
        ? 'Paid'
        : order.paymentStatus === 'failed'
          ? 'Failed'
          : 'Pending';
    const paymentStatusColor =
      order.paymentStatus === 'paid'
        ? '#15803D'
        : order.paymentStatus === 'failed'
          ? '#B91C1C'
          : '#B45309';

    const orderStatusMeta = deriveInvoiceOrderStatusMeta(order.status, order.items);

    const detailLabelX = rightCardX + 12;
    const detailValueX = rightCardX + 98;
    const detailValueWidth = rightCardWidth - 110;

    const drawDetailRow = (label: string, value: string, y: number, color = palette.textDark) => {
      doc.font('Helvetica').fontSize(9).fillColor(palette.textLight).text(label, detailLabelX, y);
      doc.font('Helvetica-Bold').fontSize(9).fillColor(color).text(value, detailValueX, y, {
        width: detailValueWidth,
        align: 'right',
      });
    };

    drawDetailRow('Order ID', order.orderId, metaY + 34);
    drawDetailRow('Order Date', formattedDate, metaY + 52);
    drawDetailRow('Payment Method', order.paymentMethod || '-', metaY + 70);
    drawDetailRow('Payment Status', paymentStatusText, metaY + 88, paymentStatusColor);

    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(palette.textLight)
      .text('Order Status', detailLabelX, metaY + 107);
    const pillWidth = Math.min(Math.max(doc.widthOfString(orderStatusMeta.badge.label) + 18, 76), detailValueWidth);
    const pillX = rightCardX + rightCardWidth - 12 - pillWidth;
    doc
      .roundedRect(pillX, metaY + 103, pillWidth, 16, 4)
      .fill(orderStatusMeta.badge.bgColor);
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(orderStatusMeta.badge.textColor)
      .text(orderStatusMeta.badge.label, pillX, metaY + 107, {
        width: pillWidth,
        align: 'center',
      });

    // Order Status Tracking Bar
    const trackerY = metaY + metaHeight + 14;
    doc
      .roundedRect(contentLeft, trackerY, contentWidth, 44, 6)
      .fillAndStroke(palette.surface, palette.divider);
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(palette.textLight)
      .text('ORDER TRACKING', contentLeft + 12, trackerY + 17);

    const steps = ['Order Placed', 'Shipped', 'Delivered'];
    const stepPositions = [contentLeft + 150, contentLeft + 305, contentLeft + 460];
    const lineY = trackerY + 16;

    for (let i = 0; i < stepPositions.length - 1; i += 1) {
      const currentX = stepPositions[i]!;
      const nextX = stepPositions[i + 1]!;
      const segmentDone = !orderStatusMeta.isTerminalNegative && orderStatusMeta.stepIndex >= i + 2;
      doc
        .moveTo(currentX + 7, lineY)
        .lineTo(nextX - 7, lineY)
        .lineWidth(2)
        .strokeColor(segmentDone ? palette.accent : palette.border)
        .stroke();
    }

    steps.forEach((stepLabel, idx) => {
      const stepNum = idx + 1;
      const cx = stepPositions[idx]!;
      const isReached = !orderStatusMeta.isTerminalNegative && orderStatusMeta.stepIndex >= stepNum;
      const isDeliveredStep = isReached && stepNum === 3;
      const dotColor = isDeliveredStep ? '#15803D' : isReached ? palette.accent : '#CBD5E1';

      doc.circle(cx, lineY, 5.5).fill(dotColor);
      if (isReached) {
        doc.circle(cx, lineY, 2).fill('#FFFFFF');
      }
      doc
        .font(isReached ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8)
        .fillColor(isReached ? palette.textDark : palette.textLight)
        .text(stepLabel, cx - 42, trackerY + 26, { width: 84, align: 'center' });
    });

    // Items Table
    let posY = trackerY + 60;
    const cols = {
      item: { x: contentLeft + 8, width: 204 },
      qty: { x: contentLeft + 216, width: 36 },
      price: { x: contentLeft + 258, width: 76 },
      subtotal: { x: contentLeft + 340, width: 82 },
      status: { x: contentLeft + 428, width: 79 },
    };

    const drawTableHeader = (y: number) => {
      doc.roundedRect(contentLeft, y, contentWidth, 26, 4).fill(palette.navy);
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor('#FFFFFF')
        .text('Book / Item', cols.item.x, y + 8, { width: cols.item.width })
        .text('Qty', cols.qty.x, y + 8, { width: cols.qty.width, align: 'center' })
        .text('Unit Price', cols.price.x, y + 8, { width: cols.price.width, align: 'right' })
        .text('Subtotal', cols.subtotal.x, y + 8, { width: cols.subtotal.width, align: 'right' })
        .text('Status', cols.status.x, y + 8, { width: cols.status.width, align: 'center' });
    };

    drawTableHeader(posY);
    posY += 28;

    order.items.forEach((item, index) => {
      const title = item.productName || 'Book Item';
      doc.font('Helvetica-Bold').fontSize(9.5);
      const titleHeight = doc.heightOfString(title, { width: cols.item.width });
      const rowHeight = Math.max(titleHeight + 16, 30);

      if (posY + rowHeight > 740) {
        doc.addPage();
        posY = 44;
        drawTableHeader(posY);
        posY += 28;
      }

      if (index % 2 === 1) {
        doc.rect(contentLeft, posY, contentWidth, rowHeight).fill(palette.surface);
      }

      const itemStatusMeta = getInvoiceItemStatusMeta(item.status);
      const itemUnitPrice = safeNumber(item.unitPrice);
      const itemSubtotal = safeNumber(item.subtotal) || itemUnitPrice * safeNumber(item.quantity);

      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(palette.textDark)
        .text(title, cols.item.x, posY + 9, { width: cols.item.width });

      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor(palette.textMuted)
        .text(item.quantity.toString(), cols.qty.x, posY + 9, {
          width: cols.qty.width,
          align: 'center',
        })
        .text(formatInvoiceCurrency(itemUnitPrice), cols.price.x, posY + 9, {
          width: cols.price.width,
          align: 'right',
        })
        .font('Helvetica-Bold')
        .fillColor(palette.textDark)
        .text(formatInvoiceCurrency(itemSubtotal), cols.subtotal.x, posY + 9, {
          width: cols.subtotal.width,
          align: 'right',
        });

      const badgeY = posY + 7;
      doc
        .roundedRect(cols.status.x + 2, badgeY, cols.status.width - 4, 16, 4)
        .fill(itemStatusMeta.bgColor);
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(itemStatusMeta.textColor)
        .text(itemStatusMeta.label, cols.status.x + 2, badgeY + 4, {
          width: cols.status.width - 4,
          align: 'center',
        });

      doc
        .moveTo(contentLeft, posY + rowHeight)
        .lineTo(contentRight, posY + rowHeight)
        .lineWidth(0.75)
        .strokeColor(palette.divider)
        .stroke();

      posY += rowHeight;
    });

    // Billing Summary & Payment Notes
    if (posY + 150 > 775) {
      doc.addPage();
      posY = 44;
    }

    const activeItems = order.items.filter(
      (item) => !['cancelled', 'returned'].includes(item.status),
    );
    const activeSubtotal = activeItems.reduce(
      (sum, item) => sum + (safeNumber(item.subtotal) || safeNumber(item.unitPrice) * item.quantity),
      0,
    );
    const subtotal =
      activeItems.length > 0
        ? activeSubtotal
        : safeNumber(order.subtotal ?? order.total);
    const discount = safeNumber(order.discount);
    const delivery = safeNumber(order.shippingCharge);
    const hasInactiveItems = activeItems.length !== order.items.length;
    const computedPayable = Math.max(subtotal - discount + delivery, 0);
    const totalPayable = hasInactiveItems
      ? computedPayable
      : order.finalPayable !== undefined && order.finalPayable !== null
        ? safeNumber(order.finalPayable)
        : order.payableAmount !== undefined && order.payableAmount !== null
          ? safeNumber(order.payableAmount)
          : computedPayable;

    const summaryTop = posY + 18;
    const notesWidth = 236;
    const summaryWidth = 264;
    const summaryX = contentRight - summaryWidth;
    const summaryHeight = 132;

    // Left Notes Card
    doc
      .roundedRect(contentLeft, summaryTop, notesWidth, summaryHeight, 6)
      .fillAndStroke(palette.surface, palette.divider);
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(palette.textLight)
      .text('PAYMENT & ORDER NOTES', contentLeft + 12, summaryTop + 12);

    const noteLines = [
      `Payment Method: ${order.paymentMethod || 'N/A'}`,
      `Payment Status: ${paymentStatusText}`,
      order.paymentId ? `Transaction ID: ${order.paymentId}` : null,
      order.couponCode ? `Coupon Applied: ${order.couponCode}` : 'Coupon Applied: None',
      hasInactiveItems
        ? 'Note: Totals reflect active (non-cancelled/non-returned) items.'
        : 'All prices are inclusive of applicable taxes.',
    ].filter((line): line is string => Boolean(line));

    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(palette.textMuted)
      .text(noteLines.join('\n'), contentLeft + 12, summaryTop + 30, {
        width: notesWidth - 24,
        lineGap: 4,
      });

    // Right Payable Breakdown Card
    doc
      .roundedRect(summaryX, summaryTop, summaryWidth, summaryHeight, 6)
      .fillAndStroke('#FFFFFF', palette.border);
    doc.rect(summaryX, summaryTop, summaryWidth, 24).fill(palette.surface);
    doc
      .moveTo(summaryX, summaryTop + 24)
      .lineTo(summaryX + summaryWidth, summaryTop + 24)
      .lineWidth(1)
      .strokeColor(palette.divider)
      .stroke();
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(palette.textLight)
      .text('BILLING SUMMARY', summaryX + 14, summaryTop + 8);

    const drawSummaryRow = (
      label: string,
      value: string,
      y: number,
      valueColor = palette.textDark,
    ) => {
      doc.font('Helvetica').fontSize(9.5).fillColor(palette.textMuted).text(label, summaryX + 14, y);
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(valueColor)
        .text(value, summaryX + 115, y, { width: summaryWidth - 129, align: 'right' });
    };

    drawSummaryRow('Subtotal', formatInvoiceCurrency(subtotal), summaryTop + 34);
    drawSummaryRow(
      order.couponCode ? `Discount (${order.couponCode})` : 'Discount',
      discount > 0 ? `- ${formatInvoiceCurrency(discount)}` : formatInvoiceCurrency(0),
      summaryTop + 54,
      discount > 0 ? '#15803D' : palette.textMuted,
    );
    drawSummaryRow('Delivery', formatInvoiceCurrency(delivery), summaryTop + 74);

    // Total highlight footer inside summary card
    doc
      .moveTo(summaryX, summaryTop + 96)
      .lineTo(summaryX + summaryWidth, summaryTop + 96)
      .lineWidth(1)
      .strokeColor(palette.border)
      .stroke();
    doc.rect(summaryX + 1, summaryTop + 97, summaryWidth - 2, 34).fill(palette.accentSoft);
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor(palette.navy)
      .text('Total', summaryX + 14, summaryTop + 108);
    doc
      .font('Helvetica-Bold')
      .fontSize(11.5)
      .fillColor(palette.accent)
      .text(formatInvoiceCurrency(totalPayable), summaryX + 115, summaryTop + 107, {
        width: summaryWidth - 129,
        align: 'right',
      });

    // Footer
    const savedInvoiceBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const footerY = Math.min(Math.max(summaryTop + summaryHeight + 24, 760), 765);
    doc
      .moveTo(contentLeft, footerY)
      .lineTo(contentRight, footerY)
      .lineWidth(0.75)
      .strokeColor(palette.divider)
      .stroke();
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(palette.navy)
      .text('Thank you for shopping with READNEST!', contentLeft, footerY + 10, {
        width: contentWidth,
        align: 'center',
        lineBreak: false,
      });
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(palette.textLight)
      .text(
        'This is a computer-generated invoice and does not require a physical signature.',
        contentLeft,
        footerY + 24,
        { width: contentWidth, align: 'center', lineBreak: false },
      );
    doc.page.margins.bottom = savedInvoiceBottom;

    doc.end();
  } catch (error) {
    console.log('Invoice Error:', error);
    sendApiResponse(res, 'notFound', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const getListOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const query = req.query as OrderSearchQuery;
    const search = typeof query.search === 'string' ? query.search.trim() : '';

    const orders = await orderRepository.findByUserLean(userId, search || undefined);

    let noResultsMessage: string | null = null;
    if (search && orders.length === 0) {
      noResultsMessage = `No orders found with Order ID "${search}"`;
    }

    sendApiResponse(res, 'orders', {
      user: req.session.user,
      orders,
      search,
      noResultsMessage,
    });
  } catch (err) {
    console.error('Orders Page Error:', err);
    sendApiResponse(res, 'notFound', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};
