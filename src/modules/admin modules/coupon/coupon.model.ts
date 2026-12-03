import mongoose, { Schema } from 'mongoose';
import type { ICoupon } from './coupon.types.js';

const couponSchema = new Schema<ICoupon>(
  {
    code: { type: String, unique: true, required: true },
    discount: { type: Number, required: true },
    start: { type: Date, required: true },
    expiry: { type: Date, required: true },
    minPurchase: { type: Number, default: 0 },
    maxDiscount: {
      type: Number,
      default: null,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      validate: {
        validator: function (v: mongoose.Types.ObjectId | null): boolean {
          if ('type' in this && this.type === 'referral') {
            return v !== null;
          }
          return true;
        },
        message: 'Referral coupons must belong to a user',
      },
    },
    type: {
      type: String,
      enum: ['general', 'referral'],
      default: 'general',
    },
    maxUse: { type: Number, default: 1 },
  },
  { timestamps: true },
);

couponSchema.index({ code: 1, userId: 1 }, { unique: true });

const Coupon = mongoose.model<ICoupon>('Coupon', couponSchema);

export default Coupon;
