import type { ClientSession, QueryFilter, Types } from 'mongoose';
import Order from './order.model.js';
import type { IOrder, OrderDocument, OrderLean } from './order.types.js';

export const orderRepository = {
  async findByOrderId(orderId: string): Promise<OrderDocument | null> {
    return Order.findOne({ orderId });
  },

  async findByOrderIdLean(orderId: string): Promise<OrderLean | null> {
    return Order.findOne({ orderId }).lean<OrderLean>().exec();
  },

  async findByOrderIdPopulatedLean(orderId: string): Promise<OrderLean | null> {
    return Order.findOne({ orderId })
      .populate('items.product', 'productImage')
      .lean<OrderLean>()
      .exec();
  },

  async findFailedByOrderAndUserLean(
    orderId: string,
    userId: string | Types.ObjectId,
  ): Promise<OrderLean | null> {
    return Order.findOne({ orderId, user: userId, paymentStatus: 'failed' })
      .lean<OrderLean>()
      .exec();
  },

  async findByUserLean(
    userId: string | Types.ObjectId,
    search?: string,
  ): Promise<OrderLean[]> {
    const query: QueryFilter<IOrder> = { user: userId };
    if (search) {
      query.orderId = { $regex: search, $options: 'i' };
    }
    return Order.find(query).sort({ createdAt: -1 }).lean<OrderLean[]>().exec();
  },

  async create(data: Record<string, unknown>): Promise<OrderDocument> {
    return Order.create(data);
  },

  async createWithSession(
    data: Record<string, unknown>,
    session: ClientSession,
  ): Promise<OrderDocument> {
    const created = await Order.create([data], { session });
    const first = created[0];
    if (!first) {
      throw new Error('Failed to create order');
    }
    return first;
  },
};
