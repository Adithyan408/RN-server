import mongoose, { Schema } from 'mongoose';
import type { IPaymentAttempt } from './payment.types.js';

const paymentAttemptSchema = new Schema<IPaymentAttempt>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    items: [
      {
        product: {
          type: Schema.Types.ObjectId,
          ref: 'Product',
          required: true,
        },
        productName: String,
        productImage: [String],
        quantity: Number,
        unitPrice: Number,
      },
    ],
    subtotal: Number,
    discount: Number,
    shippingCharge: Number,
    finalPayable: Number,
    couponCode: String,
    paymentMethod: {
      type: String,
      enum: ['Razorpay', 'WALLET'],
    },
    failureReason: String,
    gatewayOrderId: String,
    gatewayPaymentId: String,
    razorpayOrderId: String,
    convertedOrder: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
    },
    retryCount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['failed', 'converted', 'expired'],
      default: 'failed',
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true },
);

const PaymentAttempt = mongoose.model<IPaymentAttempt>(
  'paymentAttempt',
  paymentAttemptSchema,
);

export default PaymentAttempt;
