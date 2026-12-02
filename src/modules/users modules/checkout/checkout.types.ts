import type { Types } from 'mongoose';
import type { AddressBody } from '../address/address.types.js';

export interface CheckoutCartItem {
  _id: Types.ObjectId;
  name: string;
  image: string | undefined;
  quantity: number;
  price: number;
  regularPrice: number;
  offerPrice: number | null;
  stock: number;
}

export interface SelectAddressBody {
  addressId: string;
}

export interface SaveAddressBody extends AddressBody {
  addressId?: string;
}

export interface UpdateCheckoutQtyBody {
  productId: string;
  quantity: number;
}
