import type { Types } from 'mongoose';

export interface CachedCartItem {
  _id: Types.ObjectId | string;
  name: string;
  image: string | undefined;
  quantity: number;
  price: number;
  regularPrice: number;
  offerPrice: number | null;
}

export interface NormalizedCoupon {
  _id: Types.ObjectId | string;
  code: string;
  discount: number;
  minPurchase: number;
  maxDiscount: number | null;
  type: string;
  expiry: Date | string;
}

export interface PaymentState {
  cart: CachedCartItem[];
  subtotal: number;
  discount: number;
  shippingCharge: number;
  payableAmount: number;
  coupons: NormalizedCoupon[];
  selectedAddress?: Record<string, unknown> | null | undefined;
  appliedCoupon: string | null;
  couponType?: string | null | undefined;
  selectedPaymentMethod: string | null;
  razorpayOrderId: string | null;
  createdAt: number;
}

const paymentStateStore = new Map<string, PaymentState>();

/** Saves transient checkout/payment state for a user. */
export const savePaymentState = async (
  userId: Types.ObjectId | string,
  state: PaymentState,
): Promise<void> => {
  paymentStateStore.set(userId.toString(), state);
};

/** Retrieves transient checkout/payment state for a user. */
export const getPaymentState = async (
  userId: Types.ObjectId | string,
): Promise<PaymentState | null> => {
  return paymentStateStore.get(userId.toString()) ?? null;
};

/** Clears any temporary payment/checkout cache state for a user. */
export const clearPaymentState = async (
  userId: Types.ObjectId | string,
): Promise<void> => {
  paymentStateStore.delete(userId.toString());
};
