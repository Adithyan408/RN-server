import type { HydratedDocument, Types } from 'mongoose';

export interface IWishlist {
  userId: Types.ObjectId;
  products: Types.ObjectId[];
}

export type WishlistDocument = HydratedDocument<IWishlist>;

export type WishlistLean = IWishlist & {
  _id: Types.ObjectId;
};

export interface WishlistProductBody {
  productId: string;
}
