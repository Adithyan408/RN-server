import type { HydratedDocument, Types } from 'mongoose';

export type CouponType = 'general' | 'referral';

export interface ICoupon {
  code: string;
  discount: number;
  start: Date;
  expiry: Date;
  minPurchase: number;
  maxDiscount: number | null;
  userId: Types.ObjectId | null;
  type: CouponType;
  maxUse: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ICouponUsage {
  userId: Types.ObjectId;
  couponId: Types.ObjectId;
  used: boolean;
  usedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export type CouponDocument = HydratedDocument<ICoupon>;
export type CouponUsageDocument = HydratedDocument<ICouponUsage>;

export type CouponLean = ICoupon & {
  _id: Types.ObjectId;
};

export interface CouponListQuery {
  page?: string;
  search?: string;
}

export interface CouponIdQuery {
  id?: string;
}

export interface AddCouponBody {
  code: string;
  discount: number | string;
  start?: string;
  expiry: string;
  minPurchase?: number | string;
  maxDiscount?: number | string;
}

export interface UpdateCouponBody extends AddCouponBody {
  id: string;
}
