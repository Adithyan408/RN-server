import type { QueryFilter, Types } from 'mongoose';
import Coupon from './coupon.model.js';
import type { CouponDocument, CouponLean, ICoupon } from './coupon.types.js';

export const couponRepository = {
  async findPaginatedLean(
    filter: QueryFilter<ICoupon>,
    skip: number,
    limit: number,
  ): Promise<CouponLean[]> {
    return Coupon.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<CouponLean[]>()
      .exec();
  },

  async count(filter: QueryFilter<ICoupon>): Promise<number> {
    return Coupon.countDocuments(filter);
  },

  async findByCode(code: string): Promise<CouponDocument | null> {
    return Coupon.findOne({ code });
  },

  async findById(id: string | Types.ObjectId): Promise<CouponDocument | null> {
    return Coupon.findById(id);
  },

  async create(data: {
    code: string;
    discount: number;
    start: Date;
    expiry: Date;
    userId: null;
    minPurchase: number;
    maxDiscount: number | null;
    type: 'general' | 'referral';
  }): Promise<CouponDocument> {
    return Coupon.create(data);
  },

  async deleteById(id: string | Types.ObjectId): Promise<CouponDocument | null> {
    return Coupon.findByIdAndDelete(id);
  },
};
