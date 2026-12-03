import mongoose, { Schema } from 'mongoose';
import type { IReferralReward } from './user.types.js';

const referralRewardSchema = new Schema<IReferralReward>({
  referrerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  referredUserId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  couponCode: {
    type: String,
    required: true,
    unique: true,
  },
  discount: {
    type: Number,
    required: true,
  },
  used: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  usedAt: Date,
});

const ReferralReward = mongoose.model<IReferralReward>(
  'ReferralReward',
  referralRewardSchema,
);

export default ReferralReward;
