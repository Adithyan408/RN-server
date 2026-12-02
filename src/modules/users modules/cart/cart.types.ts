import type { HydratedDocument, Types } from 'mongoose';
import type { ProductLean } from '../products/product.types.js';

export interface ICartItem {
  productId: Types.ObjectId;
  quantity: number;
}

export interface IInactiveCartItem {
  productId: Types.ObjectId;
  quantity?: number | undefined;
  reason?: string | undefined;
}

export interface ICart {
  userId: Types.ObjectId;
  items: ICartItem[];
  inactiveItems: IInactiveCartItem[];
}

export type CartDocument = HydratedDocument<ICart>;

export type CartLean = ICart & {
  _id: Types.ObjectId;
};

export interface PopulatedCartItem {
  productId: ProductLean;
  quantity: number;
}

export interface PopulatedCartLean {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  items: PopulatedCartItem[];
  inactiveItems?: IInactiveCartItem[];
}

export interface AddToCartBody {
  productId: string;
}

export interface UpdateCartQtyBody {
  productId: string;
  quantity: number;
}

export interface RemoveCartQuery {
  id?: string;
}
