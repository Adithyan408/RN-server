import mongoose, { Schema } from 'mongoose';
import type { ICouponUsage } from './coupon.types.js';

const couponUsageSchema = new Schema<ICouponUsage>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    couponId: { type: Schema.Types.ObjectId, ref: 'Coupon', required: true },
    used: { type: Boolean, default: false },
    usedAt: { type: Date },
  },
  { timestamps: true },
);

couponUsageSchema.index({ userId: 1, couponId: 1 }, { unique: true });

const CouponUsage = mongoose.model<ICouponUsage>('CouponUsage', couponUsageSchema);

export default CouponUsage;
