import mongoose, { Schema } from 'mongoose';
import type { IProduct } from './product.types.js';

const productSchema = new Schema<IProduct>(
  {
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
    },
    category: {
      type: String,
      required: true,
    },
    language: {
      type: String,
      trim: true,
    },
    regularPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    productImage: {
      type: [String],
      required: true,
      default: [],
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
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

const Product = mongoose.model<IProduct>('Product', productSchema);

export default Product;
