import mongoose, { Schema } from 'mongoose';
import type { ICategory } from './category.types.js';

const categorySchema = new Schema<ICategory>(
  {
    categoryName: {
      type: String,
      required: true,
    },
    normalizedName: {
      type: String,
      required: true,
      unique: true,
    },
    isListed: {
      type: Boolean,
      default: true,
    },
    offer: {
      isOffer: { type: Boolean, default: false },
      discountValue: { type: Number, default: 0 },
      startDate: { type: Date, default: null },
      endDate: { type: Date, default: null },
    },
  },
  { timestamps: true },
);

categorySchema.index({ categoryName: 1 });
categorySchema.index({ isListed: 1, categoryName: 1 });

const Category = mongoose.model<ICategory>('Category', categorySchema);

export default Category;
