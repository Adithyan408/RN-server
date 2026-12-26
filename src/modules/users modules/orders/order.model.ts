import crypto from 'crypto';
import mongoose, { Schema } from 'mongoose';
import type { IOrder, IOrderItem } from './order.types.js';

const orderItemSchema = new Schema<IOrderItem>({
  product: {
    type: Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  category: {
    type: String,
    required: true,
  },
  productName: String,
  regularPrice: Number,
  unitPrice: Number,
  quantity: { type: Number, required: true },
  subtotal: Number,
  shippingShare: Number,
  couponDiscount: Number,
  finalAmount: Number,
  stock: { type: Number, required: true },
  productImage: {
    type: [String],
    required: true,
  },
  status: {
    type: String,
    enum: ['ordered', 'placed', 'shipped', 'delivered', 'cancelled', 'returned'],
    default: 'ordered',
  },
  returnStatus: {
    type: String,
    enum: ['none', 'requested', 'approved', 'rejected'],
    default: 'none',
  },
  returnReason: String,
  adminReturnNote: String,
  cancelledAt: Date,
  returnedAt: Date,
  refundAmount: Number,
  refundStatus: {
    type: String,
    enum: ['none', 'initiated', 'completed'],
    default: 'none',
  },
});

const orderSchema = new Schema<IOrder>(
  {
    orderId: {
      type: String,
      unique: true,
      required: true,
      index: true,
      default: () => crypto.randomUUID(),
    },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    items: [orderItemSchema],
    total: Number,
    subtotal: Number,
    discount: Number,
    shippingCharge: Number,
    payableAmount: Number,
    finalPayable: Number,
    couponCode: String,
    paymentMethod: {
      type: String,
      enum: ['COD', 'Razorpay', 'WALLET'],
      required: true,
    },
    paymentId: String,
    razorpayOrderId: String,
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed'],
      default: 'pending',
    },
    address: {
      type: Schema.Types.Mixed,
    },
    status: {
      type: String,
      enum: [
        'processing',
        'partially_cancelled',
        'cancelled',
        'completed',
        'Return_Requested',
      ],
      default: 'processing',
    },
    shippingRefunded: {
      type: Boolean,
      default: false,
    },
    couponAdjusted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

const Order = mongoose.model<IOrder>('Order', orderSchema);

export default Order;
