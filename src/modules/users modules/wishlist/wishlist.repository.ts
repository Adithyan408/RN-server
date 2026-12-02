import type { Types } from 'mongoose';
import Wishlist from './wishlist.model.js';
import type { WishlistDocument, WishlistLean } from './wishlist.types.js';

export const wishlistRepository = {
  async findByUserId(userId: string | Types.ObjectId): Promise<WishlistDocument | null> {
    return Wishlist.findOne({ userId });
  },

  async findByUserIdLean(userId: string | Types.ObjectId): Promise<WishlistLean | null> {
    return Wishlist.findOne({ userId }).lean<WishlistLean>().exec();
  },

  async createForUser(
    userId: string | Types.ObjectId,
    products: Array<string | Types.ObjectId> = [],
  ): Promise<WishlistDocument> {
    return Wishlist.create({ userId, products });
  },

  async removeProduct(
    userId: string | Types.ObjectId,
    productId: string | Types.ObjectId,
  ): Promise<void> {
    await Wishlist.updateOne({ userId }, { $pull: { products: productId } });
  },

  async clearProducts(userId: string | Types.ObjectId): Promise<void> {
    await Wishlist.updateOne({ userId }, { $set: { products: [] } });
  },
};
