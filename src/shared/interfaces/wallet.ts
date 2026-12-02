import type { HydratedDocument, Types } from 'mongoose';

export type WalletTransactionType = 'credit' | 'debit';

export interface WalletTransaction {
  type: WalletTransactionType;
  source?: string;
  amount: number;
  note: string;
  orderId?: Types.ObjectId | string | null;
  paymentId?: string | null;
  itemId?: Types.ObjectId | string | null;
  date?: Date;
}

export interface IWallet {
  user: Types.ObjectId | string;
  balance: number;
  refunded?: boolean;
  transactions: WalletTransaction[];
  createdAt?: Date;
  updatedAt?: Date;
}

export type WalletDocument = HydratedDocument<IWallet>;

export interface CreditWalletParams {
  userId: Types.ObjectId | string;
  amount: number;
  note: string;
  orderId?: Types.ObjectId | string | null;
  paymentId?: string | null;
  itemId?: Types.ObjectId | string | null;
  source?: string;
}

export interface DebitWalletParams {
  userId: Types.ObjectId | string;
  amount: number;
  note: string;
  orderId?: Types.ObjectId | string | null;
  paymentId?: string | null;
}

export interface DebitWalletResult {
  balance: number;
  debitedAmount: number;
}

export interface RefundableItem {
  subtotal?: number | string | null;
  shippingShare?: number | string | null;
}
