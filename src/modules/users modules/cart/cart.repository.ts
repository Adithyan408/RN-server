import type { Types } from 'mongoose';
import Cart from './cart.model.js';
import type {
  CartDocument,
  CartLean,
  ICartItem,
  PopulatedCartLean,
} from './cart.types.js';

export const cartRepository = {
  async findByUserId(userId: string | Types.ObjectId): Promise<CartDocument | null> {
    return Cart.findOne({ userId });
  },

  async findByUserIdLean(userId: string | Types.ObjectId): Promise<CartLean | null> {
    return Cart.findOne({ userId }).lean<CartLean>().exec();
  },

  async findByUserIdPopulated(userId: string | Types.ObjectId): Promise<CartDocument | null> {
    return Cart.findOne({ userId }).populate('items.productId');
  },

  async findByUserIdPopulatedLean(
    userId: string | Types.ObjectId,
  ): Promise<PopulatedCartLean | null> {
    return Cart.findOne({ userId })
      .populate('items.productId')
      .lean<PopulatedCartLean>()
      .exec();
  },

  async createForUser(
    userId: string | Types.ObjectId,
    items: ICartItem[] = [],
  ): Promise<CartDocument> {
    return Cart.create({ userId, items });
  },

  async removeItem(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<void> {
    await Cart.updateOne({ userId }, { $pull: { items: { productId } } });
  },

  async removeItems(
    userId: string | Types.ObjectId,
    productIds: Array<string | Types.ObjectId>,
  ): Promise<void> {
    await Cart.updateOne(
      { userId },
      { $pull: { items: { productId: { $in: productIds } } } },
    );
  },

  async updateItemQuantity(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
    quantity: number,
  ): Promise<void> {
    await Cart.updateOne(
      { userId, 'items.productId': productId },
      { $set: { 'items.$.quantity': quantity } },
    );
  },

  async setItems(userId: string | Types.ObjectId, items: ICartItem[]): Promise<void> {
    await Cart.updateOne({ userId }, { $set: { items } });
  },

  async deleteByUserId(userId: string | Types.ObjectId): Promise<void> {
    await Cart.deleteOne({ userId });
  },
};
