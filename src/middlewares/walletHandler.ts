import Wallet from '../modules/users modules/wallet/wallet.model.js';
import { HttpStatus } from '../shared/constants/httpStatus.js';
import { DEFAULT_SHIPPING_DEDUCTION } from '../shared/constants/payment.js';
import { AppError } from '../shared/errors/AppError.js';
import type {
  CreditWalletParams,
  DebitWalletParams,
  DebitWalletResult,
  RefundableItem,
  WalletDocument,
  WalletTransaction,
} from '../shared/interfaces/wallet.js';

export const creditWallet = async ({
  userId,
  amount,
  note,
  orderId = null,
  paymentId = null,
  itemId = null,
  source = 'refund',
}: CreditWalletParams): Promise<void> => {
  if (!Number.isFinite(amount) || amount <= 0) {
    console.log('Invalid wallet credit amount:', amount);
    return;
  }

  const wallet = (await Wallet.findOne({ user: userId })) as WalletDocument | null;

  if (wallet && wallet.transactions?.length) {
    const isDuplicate = wallet.transactions.some((tx: WalletTransaction) => {
      if (paymentId && source === 'webhook_refund') {
        return tx.paymentId === paymentId && tx.source === source;
      }

      if (paymentId && itemId) {
        return (
          tx.paymentId === paymentId &&
          tx.itemId?.toString() === itemId.toString() &&
          tx.source === source
        );
      }

      return false;
    });

    if (isDuplicate) {
      console.log('Duplicate wallet credit prevented:', {
        paymentId,
        itemId,
        source,
      });
      return;
    }
  }

  await Wallet.findOneAndUpdate(
    { user: userId },
    {
      $inc: { balance: amount },
      $push: {
        transactions: {
          type: 'credit',
          source,
          amount,
          note,
          orderId,
          paymentId,
          itemId,
          date: new Date(),
        },
      },
    },
    { upsert: true, new: true },
  );
};

export const calculateRefundAmount = (
  item: RefundableItem,
  orderShipping = 0,
  deductShipping = false,
): number => {
  let refund = Number(item.subtotal || 0);

  if (!Number.isFinite(refund)) {
    return 0;
  }

  if (!deductShipping) {
    refund += Number(orderShipping || 0);
  }

  if (deductShipping) {
    refund -= Number(item.shippingShare || orderShipping || DEFAULT_SHIPPING_DEDUCTION);
  }

  return Math.max(refund, 0);
};

/**
 * Debit amount from user's wallet
 * Used for WALLET order payments
 */
export const debitWallet = async ({
  userId,
  amount,
  note,
  orderId = null,
  paymentId = null,
}: DebitWalletParams): Promise<DebitWalletResult> => {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError('Invalid wallet debit amount', HttpStatus.BAD_REQUEST);
  }

  const wallet = (await Wallet.findOne({ user: userId })) as WalletDocument | null;

  if (!wallet) {
    throw new AppError('Wallet not found', HttpStatus.NOT_FOUND);
  }

  if (wallet.balance < amount) {
    throw new AppError('Insufficient wallet balance', HttpStatus.BAD_REQUEST);
  }

  wallet.balance = Number(wallet.balance) - Number(amount);

  wallet.transactions.push({
    type: 'debit',
    amount: Number(amount),
    note,
    orderId,
    paymentId,
  });

  await wallet.save();

  return {
    balance: wallet.balance,
    debitedAmount: amount,
  };
};
