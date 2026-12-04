import Order from '../../users modules/orders/order.model.js';
import User from '../../users modules/user/user.model.js';
import type { UserDocument } from '../../users modules/user/user.types.js';
import type { SalesTableRow } from './admin.types.js';

const SALES_MATCH = {
  paymentStatus: { $ne: 'failed' },
  $or: [
    { paymentMethod: 'COD', 'items.status': 'delivered' },
    { paymentMethod: { $in: ['Razorpay', 'WALLET'] } },
  ],
};

export const adminRepository = {
  async findAdminByEmail(email: string): Promise<UserDocument | null> {
    return User.findOne({ email, isAdmin: true });
  },

  async countActiveCustomers(): Promise<number> {
    return User.countDocuments({ isBlocked: false });
  },

  async countCompletedOrders(): Promise<number> {
    const agg = await Order.aggregate<{ count: number }>([
      { $unwind: '$items' },
      { $match: SALES_MATCH },
      { $group: { _id: '$_id' } },
      { $count: 'count' },
    ]);
    return agg[0]?.count ?? 0;
  },

  async getLifetimeSales(toDate: Date): Promise<{ totalSales: number; totalDiscount: number }> {
    const agg = await Order.aggregate<{ totalSales: number; discount: number }>([
      { $match: { createdAt: { $lte: toDate } } },
      { $unwind: '$items' },
      { $match: SALES_MATCH },
      {
        $group: {
          _id: null,
          totalSales: { $sum: '$items.subtotal' },
          discount: {
            $sum: {
              $subtract: ['$items.regularPrice', '$items.unitPrice'],
            },
          },
        },
      },
    ]);
    return {
      totalSales: agg[0]?.totalSales ?? 0,
      totalDiscount: agg[0]?.discount ?? 0,
    };
  },

  async getFilteredSalesSummary(
    fromDate: Date,
    toDate: Date,
  ): Promise<{ ordersCount: number; orderAmount: number; discountAmount: number; netSales: number }> {
    const agg = await Order.aggregate<{
      ordersCount: number;
      orderAmount: number;
      discountAmount: number;
      netSales: number;
    }>([
      { $match: { createdAt: { $gte: fromDate, $lte: toDate } } },
      { $unwind: '$items' },
      { $match: SALES_MATCH },
      {
        $group: {
          _id: null,
          ordersCount: { $addToSet: '$_id' },
          orderAmount: { $sum: '$items.regularPrice' },
          discountAmount: {
            $sum: {
              $subtract: ['$items.regularPrice', '$items.unitPrice'],
            },
          },
          netSales: { $sum: '$items.subtotal' },
        },
      },
      {
        $project: {
          ordersCount: { $size: '$ordersCount' },
          orderAmount: 1,
          discountAmount: 1,
          netSales: 1,
        },
      },
    ]);

    return (
      agg[0] ?? {
        ordersCount: 0,
        orderAmount: 0,
        discountAmount: 0,
        netSales: 0,
      }
    );
  },

  async getSalesByMonth(
    fromDate: Date,
    toDate: Date,
  ): Promise<Array<{ _id: string; total: number }>> {
    return Order.aggregate<{ _id: string; total: number }>([
      { $match: { createdAt: { $gte: fromDate, $lte: toDate } } },
      { $unwind: '$items' },
      { $match: SALES_MATCH },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m', date: '$createdAt' },
          },
          total: { $sum: '$items.subtotal' },
        },
      },
      { $sort: { _id: 1 } },
    ]);
  },

  async getTopProducts(limit = 5): Promise<Array<{ _id: unknown; name: string; sold: number }>> {
    return Order.aggregate([
      { $unwind: '$items' },
      { $match: SALES_MATCH },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.productName' },
          sold: { $sum: '$items.quantity' },
        },
      },
      { $sort: { sold: -1 } },
      { $limit: limit },
    ]);
  },

  async getTopCategories(limit = 3): Promise<Array<{ name: string; sold: number }>> {
    const data = await Order.aggregate<{ _id: string; sold: number }>([
      { $unwind: '$items' },
      { $match: SALES_MATCH },
      {
        $group: {
          _id: '$items.category',
          sold: { $sum: '$items.quantity' },
        },
      },
      { $sort: { sold: -1 } },
      { $limit: limit },
    ]);
    return data.map((c) => ({ name: c._id, sold: c.sold }));
  },

  async getTopPaymentMethod(): Promise<{ _id: string; count: number } | null> {
    const agg = await Order.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$paymentMethod', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 1 },
    ]);
    return agg[0] ?? null;
  },

  async getSalesTableRows(
    fromDate: Date,
    toDate: Date,
    includeDiscount = false,
    signedAmount = true,
  ): Promise<SalesTableRow[]> {
    return Order.aggregate<SalesTableRow>([
      { $match: { createdAt: { $gte: fromDate, $lte: toDate } } },
      { $unwind: '$items' },
      { $match: SALES_MATCH },
      {
        $lookup: {
          from: 'users',
          localField: 'user',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $project: {
          orderId: 1,
          username: '$user.name',
          date: '$createdAt',
          product: '$items.productName',
          quantity: '$items.quantity',
          status: '$items.status',
          amount: signedAmount
            ? {
                $cond: [
                  { $in: ['$items.status', ['cancelled', 'returned']] },
                  { $multiply: ['$items.subtotal', -1] },
                  '$items.subtotal',
                ],
              }
            : '$items.subtotal',
          ...(includeDiscount
            ? {
                discount: {
                  $subtract: ['$items.regularPrice', '$items.unitPrice'],
                },
              }
            : {}),
        },
      },
      { $sort: { date: -1 } },
    ]);
  },

  async getRefundAmount(fromDate: Date, toDate: Date): Promise<number> {
    const agg = await Order.aggregate<{ refundAmount: number }>([
      { $match: { createdAt: { $gte: fromDate, $lte: toDate } } },
      { $unwind: '$items' },
      {
        $match: {
          'items.status': { $in: ['cancelled', 'returned'] },
        },
      },
      {
        $group: {
          _id: null,
          refundAmount: { $sum: '$items.subtotal' },
        },
      },
    ]);
    return agg[0]?.refundAmount ?? 0;
  },
};
