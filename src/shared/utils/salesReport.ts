import Order from '../../modules/users modules/orders/order.model.js';

export interface SalesReportInput {
  filter?: string | undefined;
  start?: string | undefined;
  end?: string | undefined;
}

export interface SalesReportRow {
  orderId: string;
  username: string;
  date: Date;
  product: string;
  quantity: number;
  status: string;
  amount: number;
  discount: number;
}

export interface SalesReportResult {
  fromDate: Date;
  toDate: Date;
  salesData: SalesReportRow[];
  summary: {
    orders: number;
    totalSales: number;
    refundAmount: number;
    totalDiscount: number;
    revenue: number;
  };
}

const parseLocalBoundaryDate = (
  value: string | undefined,
  boundary: 'start' | 'end',
  fallback: Date,
): Date => {
  if (!value) return fallback;
  const trimmed = value.trim();
  const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  const parsed = isoDateOnly
    ? new Date(`${trimmed}T${boundary === 'start' ? '00:00:00.000' : '23:59:59.999'}`)
    : new Date(trimmed);

  if (Number.isNaN(parsed.getTime())) {
    return fallback;
  }

  if (boundary === 'start') {
    parsed.setHours(0, 0, 0, 0);
  } else {
    parsed.setHours(23, 59, 59, 999);
  }

  return parsed;
};

export const getDateRangeFromFilter = (
  filter?: string,
  start?: string,
  end?: string,
): { fromDate: Date; toDate: Date } => {
  const now = new Date();
  let fromDate: Date;
  let toDate: Date;

  switch (filter) {
    case 'today':
      fromDate = new Date();
      fromDate.setHours(0, 0, 0, 0);
      toDate = new Date();
      break;

    case 'week':
      fromDate = new Date();
      fromDate.setDate(now.getDate() - 6);
      fromDate.setHours(0, 0, 0, 0);
      toDate = new Date();
      break;

    case 'month':
      fromDate = new Date(now.getFullYear(), now.getMonth(), 1);
      fromDate.setHours(0, 0, 0, 0);
      toDate = new Date();
      break;

    case 'year':
      fromDate = new Date(now.getFullYear(), 0, 1);
      fromDate.setHours(0, 0, 0, 0);
      toDate = new Date();
      break;

    case 'custom': {
      const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1);
      defaultStart.setHours(0, 0, 0, 0);
      const defaultEnd = new Date();
      defaultEnd.setHours(23, 59, 59, 999);

      fromDate = parseLocalBoundaryDate(start, 'start', defaultStart);
      toDate = parseLocalBoundaryDate(end, 'end', defaultEnd);
      if (fromDate > toDate) {
        const swappedStart = new Date(toDate);
        swappedStart.setHours(0, 0, 0, 0);
        const swappedEnd = new Date(fromDate);
        swappedEnd.setHours(23, 59, 59, 999);
        fromDate = swappedStart;
        toDate = swappedEnd;
      }
      break;
    }

    default:
      fromDate = new Date(now.getFullYear(), now.getMonth(), 1);
      fromDate.setHours(0, 0, 0, 0);
      toDate = new Date();
  }

  return { fromDate, toDate };
};

export const getSalesReportData = async ({
  filter,
  start,
  end,
}: SalesReportInput): Promise<SalesReportResult> => {
  const { fromDate, toDate } = getDateRangeFromFilter(filter, start, end);

  const salesMatch = {
    $or: [
      { paymentMethod: 'COD', 'items.status': 'delivered' },
      { paymentMethod: { $in: ['Razorpay', 'WALLET'] } },
    ],
  };

  const salesData = await Order.aggregate<SalesReportRow>([
    { $match: { createdAt: { $gte: fromDate, $lte: toDate } } },
    { $unwind: '$items' },
    { $match: salesMatch },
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
        amount: {
          $cond: [
            { $in: ['$items.status', ['cancelled', 'returned']] },
            { $multiply: ['$items.subtotal', -1] },
            '$items.subtotal',
          ],
        },
        discount: {
          $subtract: ['$items.regularPrice', '$items.unitPrice'],
        },
      },
    },
    { $sort: { date: -1 } },
  ]);

  const uniqueOrders = new Set(salesData.map((s) => s.orderId)).size;
  const totalSales = salesData
    .filter((s) => s.amount > 0)
    .reduce((a, b) => a + b.amount, 0);
  const refundAmount = salesData
    .filter((s) => s.amount < 0)
    .reduce((a, b) => a + Math.abs(b.amount), 0);
  const totalDiscount = salesData.reduce((a, b) => a + (b.discount || 0), 0);

  return {
    fromDate,
    toDate,
    salesData,
    summary: {
      orders: uniqueOrders,
      totalSales,
      refundAmount,
      totalDiscount,
      revenue: totalSales - refundAmount,
    },
  };
};
