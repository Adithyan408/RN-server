import type { Request, Response } from 'express';
import type { QueryFilter } from 'mongoose';
import { creditWallet } from '../../../middlewares/walletHandler.js';
import { ERROR_MESSAGES } from '../../../shared/constants/errorMessages.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { getParam } from '../../../shared/utils/request.js';
import { adminOrderRepository } from './order.repository.js';
import type {
  AdminOrderItemStatusBody,
  AdminOrderListQuery,
  AdminOrderStatusBody,
  AdminRejectReturnBody,
  IOrder,
  OrderItemStatus,
  OrderStatus,
} from './order.types.js';

const safeNumber = (v: unknown): number =>
  Number.isFinite(Number(v)) ? Number(v) : 0;

const ADMIN_STATUS_FLOW: Record<OrderItemStatus, readonly OrderItemStatus[]> = {
  ordered: ['shipped'],
  placed: ['shipped'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  returned: [],
};

export const loadOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    const query = req.query as AdminOrderListQuery;
    const search = typeof query.search === 'string' ? query.search.trim() : undefined;
    const statusFilter = query.status;
    const page = Number.parseInt(query.page ?? '', 10) || 1;
    const limit = 10;

    const match: QueryFilter<IOrder> = {
      paymentStatus: { $ne: 'failed' },
    };

    if (search) {
      const userIds = await adminOrderRepository.findMatchingUserIds(search);
      match.$or = [
        { orderId: { $regex: search, $options: 'i' } },
        { user: { $in: userIds } },
      ];
    }

    const [orders, totalOrders] = await Promise.all([
      adminOrderRepository.findPaginatedLean(match, (page - 1) * limit, limit),
      adminOrderRepository.count(match),
    ]);

    const processedOrders = orders.map((order) => {
      const hasReturnRequest = order.items?.some(
        (item) => item.returnStatus === 'requested',
      );

      return {
        ...order,
        overallStatus: hasReturnRequest ? 'return_requested' : order.status,
        hasReturnRequest,
      };
    });

    const finalOrders = statusFilter
      ? processedOrders.filter((o) => o.overallStatus === statusFilter)
      : processedOrders;

    const totalPages = Math.ceil(totalOrders / limit);

    sendApiResponse(res, 'orderList', {
      orders: finalOrders,
      currentPage: page,
      totalPages,
      search,
      statusFilter,
    });
  } catch (error) {
    console.error('Admin Orders Error:', error);
    sendApiResponse(res, 'admin-error', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const orderDetails = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = getParam(req.params.orderId);
    if (!orderId) {
      sendApiResponse(res, 'notFound', undefined, HttpStatus.NOT_FOUND);
      return;
    }

    const order = await adminOrderRepository.findByOrderIdDetailedLean(orderId);
    if (!order) {
      sendApiResponse(res, 'notFound', undefined, HttpStatus.NOT_FOUND);
      return;
    }

    sendApiResponse(res, 'orderItems', { order });
  } catch (error) {
    console.log('Order Details Error:', error);
    sendApiResponse(res, 'admin-error', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const updateOrderStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = getParam(req.params.orderId);
    const { status } = req.body as Partial<AdminOrderStatusBody>;

    const allowedStatuses: readonly OrderStatus[] = [
      'processing',
      'partially_cancelled',
      'cancelled',
      'completed',
    ];

    if (!orderId || !status || !allowedStatuses.includes(status)) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Invalid status' });
      return;
    }

    await adminOrderRepository.updateStatusByOrderId(orderId, status);
    res.json({ success: true });
  } catch (error) {
    console.log('Order Status Update Error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: ERROR_MESSAGES.SERVER.INTERNAL_ERROR,
    });
  }
};

export const updateItemStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = getParam(req.params.orderId);
    const itemId = getParam(req.params.itemId);
    const { status } = req.body as Partial<AdminOrderItemStatusBody>;

    if (!orderId || !itemId || !status) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Invalid parameters' });
      return;
    }

    const order = await adminOrderRepository.findByOrderId(orderId);
    if (!order) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: ERROR_MESSAGES.ORDER.NOT_FOUND,
      });
      return;
    }

    const item = order.items.id(itemId);
    if (!item) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'Item not found' });
      return;
    }

    if (['cancelled', 'returned'].includes(item.status)) {
      res.json({
        success: false,
        message: `Item is already ${item.status} and cannot be updated`,
      });
      return;
    }

    const previousStatus = item.status;
    const allowedNextStatuses = ADMIN_STATUS_FLOW[item.status] ?? [];

    if (!allowedNextStatuses.includes(status)) {
      res.json({
        success: false,
        message: `Cannot change status from ${item.status} to ${status}`,
      });
      return;
    }

    item.status = status;

    if (status === 'cancelled' && previousStatus !== 'cancelled') {
      await adminOrderRepository.restoreProductStock(item.product, item.quantity);
    }

    const allStatuses = order.items.map((i) => i.status);

    if (allStatuses.every((s) => s === 'delivered')) {
      order.status = 'completed';
    } else if (allStatuses.every((s) => s === 'cancelled')) {
      order.status = 'cancelled';
    } else if (allStatuses.includes('cancelled')) {
      order.status = 'partially_cancelled';
    } else {
      order.status = 'processing';
    }

    await order.save();
    res.json({ success: true });
  } catch (err) {
    console.log('Update item status error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: ERROR_MESSAGES.SERVER.INTERNAL_ERROR,
    });
  }
};

export const approveReturn = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = getParam(req.params.orderId);
    const itemId = getParam(req.params.itemId);

    if (!orderId || !itemId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Invalid parameters' });
      return;
    }

    const order = await adminOrderRepository.findByOrderId(orderId);
    if (!order) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: ERROR_MESSAGES.ORDER.NOT_FOUND,
      });
      return;
    }

    const item = order.items.id(itemId);
    if (!item || item.returnStatus !== 'requested') {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: 'Invalid return request',
      });
      return;
    }

    if ((item.refundAmount ?? 0) > 0) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: 'Refund already processed',
      });
      return;
    }

    const shippingCharge = safeNumber(order.shippingCharge);
    const totalPaid = safeNumber(order.finalPayable ?? order.payableAmount);
    const refundablePool = Math.max(totalPaid - shippingCharge, 0);
    const refundBaseItems = order.items.filter((i) => i.status !== 'cancelled');

    const totalItemsValue = refundBaseItems.reduce(
      (sum, i) => sum + safeNumber(i.finalAmount || i.subtotal),
      0,
    );

    if (totalItemsValue === 0) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: 'No refundable amount left',
      });
      return;
    }

    const itemValue = safeNumber(item.finalAmount || item.subtotal);
    let refundAmount = (itemValue / totalItemsValue) * refundablePool;
    refundAmount = Math.round(refundAmount);
    refundAmount = Math.max(refundAmount, 0);

    item.returnStatus = 'approved';
    item.status = 'returned';
    item.returnedAt = new Date();
    item.refundAmount = refundAmount;

    const activeItems = order.items.filter(
      (i) => !['cancelled', 'returned'].includes(i.status),
    );

    order.status = activeItems.length === 0 ? 'cancelled' : 'partially_cancelled';
    await order.save();

    await creditWallet({
      userId: order.user,
      amount: refundAmount,
      note: 'Refund for returned item (shipping excluded)',
      orderId: order.orderId.toString(),
      paymentId: order.paymentId ?? null,
      itemId: item._id?.toString() ?? null,
      source: 'return_refund',
    });

    await adminOrderRepository.restoreProductStock(item.product, item.quantity);

    res.status(HttpStatus.OK).json({
      success: true,
      message: `Return approved. ₹${refundAmount} credited to wallet.`,
    });
  } catch (err) {
    console.error('Approve Return Error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Server error while approving return',
    });
  }
};

export const rejectReturn = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = getParam(req.params.orderId);
    const itemId = getParam(req.params.itemId);
    const { note } = req.body as Partial<AdminRejectReturnBody>;

    if (!orderId || !itemId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Invalid parameters' });
      return;
    }

    const order = await adminOrderRepository.findByOrderId(orderId);
    if (!order) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: ERROR_MESSAGES.ORDER.NOT_FOUND,
      });
      return;
    }

    const item = order.items.id(itemId);
    if (!item) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'Item not found' });
      return;
    }

    if (item.returnStatus !== 'requested') {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'No return request to reject',
      });
      return;
    }

    item.returnStatus = 'rejected';
    if (note !== undefined) {
      item.adminReturnNote = note;
    }

    await order.save();
    res.json({ success: true, message: 'Return rejected' });
  } catch (err) {
    console.log('Reject Return Error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: ERROR_MESSAGES.SERVER.INTERNAL_ERROR,
    });
  }
};
