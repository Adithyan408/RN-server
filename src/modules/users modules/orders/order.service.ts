import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { creditWallet } from '../../../middlewares/walletHandler.js';
import { ERROR_MESSAGES } from '../../../shared/constants/errorMessages.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { getParam } from '../../../shared/utils/request.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import { productRepository } from '../products/product.repository.js';
import { orderRepository } from './order.repository.js';
import type { OrderSearchQuery, ReturnOrderBody } from './order.types.js';
// @ts-expect-error -- pending admin coupon model migration
import Coupon from '../../models/couponSchema.js';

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
      res.status(HttpStatus.NOT_FOUND).render('notFound');
      return;
    }

    const order = await orderRepository.findByOrderIdPopulatedLean(orderId);
    if (!order) {
      res.status(HttpStatus.NOT_FOUND).render('notFound');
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

    res.render('orderDetails', {
      order: orderView,
      selectedAddress: order.address,
      isInvoiceAvailable,
      canCancelIndividually,
      isRetryEligible,
    });
  } catch (err) {
    console.error('Order Details Error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).render('notFound');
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
      res.render('notFound');
      return;
    }

    const order = await orderRepository.findByOrderId(orderId);
    if (!order) {
      res.render('notFound');
      return;
    }

    const item = order.items.id(itemId);
    if (!item || item.status !== 'delivered') {
      res.status(HttpStatus.NOT_FOUND).render('notFound');
      return;
    }

    if (item.returnStatus !== 'none') {
      res.status(HttpStatus.BAD_REQUEST).redirect(`/orders/${orderId}`);
      return;
    }

    item.returnStatus = 'requested';
    if (returnReason) {
      item.returnReason = returnReason;
    }

    await order.save();
    res.redirect(`/orders/${orderId}`);
  } catch (err) {
    console.log('Return Item Error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).render('notFound');
  }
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

    const doc = new PDFDocument({ margin: 40 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${invoiceName}"`);

    doc.pipe(fs.createWriteStream(invoicePath));
    doc.pipe(res);

    const logoPath = path.join('public', 'images', 'logo2.png');
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, 40, 30, { width: 70 });
    }

    doc.fontSize(26).fillColor('#333').text('READNEST', { align: 'center' });
    doc.fontSize(12).fillColor('#666').text('Digital Book Store', {
      align: 'center',
    });

    doc.moveTo(40, 100).lineTo(550, 100).stroke('#ccc');
    doc.moveDown(2);

    doc.fontSize(20).fillColor('#222').text('INVOICE', { align: 'center' });
    doc.moveDown(1);

    doc
      .fontSize(12)
      .fillColor('#444')
      .text(`Order ID: ${order.orderId}`, { align: 'center' })
      .text(`Order Date: ${new Date(order.createdAt ?? Date.now()).toLocaleString()}`, {
        align: 'center',
      });

    doc.moveDown(2);

    if (order.address) {
      const a = order.address;
      const boxX = 40;
      const boxY = doc.y;
      const boxWidth = 510;
      const padding = 10;

      const addressText = `${a.addressLabel ?? ''}
${a.houseName ?? ''}, ${a.street ?? ''}
${a.city ?? a.district ?? ''}, ${a.state ?? ''} - ${a.pincode ?? ''}
Phone: ${a.phone ?? ''}`;

      doc.fontSize(12);
      const textHeight = doc.heightOfString(addressText, {
        width: boxWidth - padding * 2,
        lineGap: 2,
      });

      const boxHeight = textHeight + padding * 2 + 20;
      doc.roundedRect(boxX, boxY, boxWidth, boxHeight, 8).stroke('#999');

      doc
        .fontSize(14)
        .fillColor('#222')
        .text('Delivery Address', boxX + padding, boxY + 8);

      doc
        .fontSize(12)
        .fillColor('#444')
        .text(addressText, boxX + padding, boxY + 28, {
          width: boxWidth - padding * 2,
          lineGap: 2,
        });

      doc.y = boxY + boxHeight + 10;
    }

    doc.fontSize(14).fillColor('#222').text('Order Items', { underline: true });

    const tableTop = doc.y + 10;
    const columnX = {
      item: 40,
      qty: 220,
      price: 290,
      subtotal: 380,
      status: 480,
    };

    doc.rect(40, tableTop, 510, 22).fill('#f2f2f2').stroke();

    doc
      .fillColor('#000')
      .fontSize(12)
      .text('Item', columnX.item, tableTop + 6)
      .text('Qty', columnX.qty, tableTop + 6)
      .text('Price', columnX.price, tableTop + 6)
      .text('Subtotal', columnX.subtotal, tableTop + 6)
      .text('Status', columnX.status, tableTop + 6);

    let posY = tableTop + 30;

    order.items.forEach((item) => {
      let statusLabel = '';
      let statusColor = '#555';

      switch (item.status) {
        case 'ordered':
        case 'placed':
          statusLabel = 'Order Placed';
          statusColor = '#1565c0';
          break;
        case 'shipped':
          statusLabel = 'Shipped';
          statusColor = '#6a1b9a';
          break;
        case 'delivered':
          statusLabel = 'Delivered';
          statusColor = '#2e7d32';
          break;
        case 'returned':
          statusLabel = 'Returned (Refunded)';
          statusColor = '#ef6c00';
          break;
        case 'cancelled':
          statusLabel = 'Cancelled';
          statusColor = '#c62828';
          break;
        default:
          statusLabel = 'Processing';
          statusColor = '#555';
      }

      doc
        .fillColor('#333')
        .text(item.productName ?? '', columnX.item, posY)
        .text(item.quantity.toString(), columnX.qty, posY)
        .text(`₹${safeNumber(item.unitPrice)}`, columnX.price, posY)
        .text(`₹${safeNumber(item.subtotal)}`, columnX.subtotal, posY)
        .fillColor(statusColor)
        .text(statusLabel, columnX.status, posY);

      doc
        .moveTo(40, posY + 18)
        .lineTo(550, posY + 18)
        .stroke('#ddd');

      posY += 25;
    });

    const subtotal = order.items
      .filter((item) => item.status === 'delivered')
      .reduce((sum, item) => sum + safeNumber(item.subtotal), 0);

    const discount = safeNumber(order.discount);
    const shippingCharge = safeNumber(order.shippingCharge);
    const totalPaid = safeNumber(order.finalPayable);

    doc.roundedRect(300, posY + 10, 250, 120, 8).stroke('#999');

    doc
      .fontSize(12)
      .fillColor('#444')
      .text(`Subtotal (Delivered Items): ₹${subtotal}`, 320, posY + 25)
      .text(`Discount: ₹${discount}`, 320, posY + 45)
      .text(`Shipping: ₹${shippingCharge}`, 320, posY + 65)
      .fontSize(13)
      .fillColor('#000')
      .text(`Total Amount Paid: ₹${totalPaid}`, 320, posY + 90);

    doc.moveDown(5);

    doc
      .fontSize(10)
      .fillColor('#777')
      .text('Thank you for shopping with READNEST!', { align: 'center' });

    doc.end();
  } catch (error) {
    console.log('Invoice Error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).render('notFound');
  }
};

export const getListOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.redirect('/login');
      return;
    }

    const query = req.query as OrderSearchQuery;
    const search = typeof query.search === 'string' ? query.search.trim() : '';

    const orders = await orderRepository.findByUserLean(userId, search || undefined);

    let noResultsMessage: string | null = null;
    if (search && orders.length === 0) {
      noResultsMessage = `No orders found with Order ID "${search}"`;
    }

    res.render('orders', {
      user: req.session.user,
      orders,
      search,
      noResultsMessage,
    });
  } catch (err) {
    console.error('Orders Page Error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).render('notFound');
  }
};
