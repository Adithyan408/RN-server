export type { IWallet, WalletDocument } from '../../../shared/interfaces/wallet.js';

export interface WalletQuery {
  page?: string;
}

export interface CreateWalletOrderBody {
  amount: number;
}

export interface VerifyWalletPaymentBody {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  amount: number;
}
