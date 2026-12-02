import type { Types } from 'mongoose';
import type { NormalizedCoupon } from './paymentCache.js';

export interface RawCouponLike {
  _id: Types.ObjectId | string;
  code: string;
  discount: number;
  minPurchase?: number | null | undefined;
  maxDiscount?: number | null | undefined;
  type?: string | undefined;
  expiry: Date | string;
}

/** Normalizes raw coupon documents into consistent response objects. */
export const normalizeCoupons = (coupons: RawCouponLike[]): NormalizedCoupon[] => {
  return coupons.map((coupon) => ({
    _id: coupon._id,
    code: coupon.code,
    discount: Number(coupon.discount ?? 0),
    minPurchase: Number(coupon.minPurchase ?? 0),
    maxDiscount: coupon.maxDiscount ?? null,
    type: coupon.type ?? 'general',
    expiry: coupon.expiry,
  }));
};
