import type { Types } from 'mongoose';
import Wallet from './wallet.model.js';
import type { IWallet, WalletDocument } from './wallet.types.js';

export type WalletLean = IWallet & {
  _id: Types.ObjectId;
};

export const walletRepository = {
  async findByUserId(userId: string | Types.ObjectId): Promise<WalletDocument | null> {
    return Wallet.findOne({ user: userId });
  },

  async findByUserIdLean(userId: string | Types.ObjectId): Promise<WalletLean | null> {
    return Wallet.findOne({ user: userId }).lean<WalletLean>().exec();
  },

  async createForUser(userId: string | Types.ObjectId): Promise<WalletDocument> {
    return Wallet.create({ user: userId });
  },

  async refundOutOfStock(
    userId: string | Types.ObjectId,
    amount: number,
    note = 'Order failed - Out of stock',
  ): Promise<void> {
    await Wallet.updateOne(
      { user: userId },
      {
        $inc: { balance: amount },
        $push: {
          transactions: {
            amount,
            type: 'credit',
            note,
            date: new Date(),
          },
        },
      },
    );
  },
};
