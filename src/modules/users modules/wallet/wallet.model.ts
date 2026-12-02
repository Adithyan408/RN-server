import mongoose, { Schema } from 'mongoose';
import type { IWallet } from './wallet.types.js';

const walletSchema = new Schema<IWallet>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    balance: {
      type: Number,
      default: 0,
      min: 0,
    },
    refunded: {
      type: Boolean,
      default: false,
    },
    transactions: [
      {
        type: {
          type: String,
          enum: ['credit', 'debit'],
          required: true,
        },
        source: {
          type: String,
        },
        amount: {
          type: Number,
          required: true,
        },
        note: {
          type: String,
        },
        orderId: {
          type: String,
          default: null,
        },
        paymentId: {
          type: String,
          default: null,
        },
        itemId: {
          type: Schema.Types.ObjectId,
          default: null,
        },
        date: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true },
);

const Wallet = mongoose.model<IWallet>('Wallet', walletSchema);

export default Wallet;
