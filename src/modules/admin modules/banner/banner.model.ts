import mongoose, { Schema } from 'mongoose';
import type { IBanner } from './banner.types.js';

const bannerSchema = new Schema<IBanner>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    bannerImage: {
      type: String,
      default: null,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      required: true,
    },
  },
  { timestamps: true },
);

bannerSchema.index({ title: 1 });
bannerSchema.index({ createdAt: -1 });

const Banner = mongoose.model<IBanner>('Banner', bannerSchema);

export default Banner;
