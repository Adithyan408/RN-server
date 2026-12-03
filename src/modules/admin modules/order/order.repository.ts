import type { QueryFilter, Types } from 'mongoose';
import Order from '../../users modules/orders/order.model.js';
import Product from '../../users modules/products/product.model.js';
import User from '../../users modules/user/user.model.js';
import type {
  IOrder,
  OrderDocument,
  OrderLean,
  OrderStatus,
} from './order.types.js';

export const adminOrderRepository = {
  async findMatchingUserIds(search: string): Promise<Types.ObjectId[]> {
    const users = await User.find({
      $or: [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ],
    })
      .select('_id')
      .lean<Array<{ _id: Types.ObjectId }>>()
      .exec();

    return users.map((u) => u._id);
  },

  async findPaginatedLean(
    match: QueryFilter<IOrder>,
    skip: number,
    limit: number,
  ): Promise<OrderLean[]> {
    return Order.find(match)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<OrderLean[]>()
      .exec();
  },

  async count(match: QueryFilter<IOrder>): Promise<number> {
    return Order.countDocuments(match);
  },

  async findByOrderId(orderId: string): Promise<OrderDocument | null> {
    return Order.findOne({ orderId });
  },

  async findByOrderIdDetailedLean(orderId: string): Promise<OrderLean | null> {
    return Order.findOne({ orderId })
      .populate('user', 'name email phone')
      .populate('items.product', 'productName productImage regularPrice')
      .lean<OrderLean>()
      .exec();
  },

  async updateStatusByOrderId(orderId: string, status: OrderStatus): Promise<void> {
    await Order.findOneAndUpdate({ orderId }, { status });
  },

  async restoreProductStock(
    productId: string | Types.ObjectId,
    quantity: number,
  ): Promise<void> {
    await Product.findByIdAndUpdate(productId, { $inc: { stock: quantity } });
  },
};
