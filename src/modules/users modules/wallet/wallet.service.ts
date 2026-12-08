import '../../../config/env.js';
import crypto from 'crypto';
import type { Request, Response } from 'express';
import Razorpay from 'razorpay';
import { creditWallet, debitWallet } from '../../../middlewares/walletHandler.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { getPaymentState } from '../../../shared/utils/paymentCache.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import { walletRepository } from './wallet.repository.js';
import type {
  CreateWalletOrderBody,
  VerifyWalletPaymentBody,
  WalletQuery,
} from './wallet.types.js';

const razorpay = new Razorpay({
  key_id: process.env.RAZO_API_KEY ?? '',
  key_secret: process.env.RAZO_KEY_SECRET ?? '',
});

export const loadWallet = async (req: Request, res: Response): Promise<void> => {
  try {
    const query = req.query as WalletQuery;
    const page = Math.max(Number.parseInt(query.page ?? '', 10) || 1, 1);
    const limit = 4;
    const skip = (page - 1) * limit;

    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    let wallet = await walletRepository.findByUserId(userId);

    if (!wallet) {
      wallet = await walletRepository.createForUser(userId);
    }

    let totalRefunds = 0;
    let totalSpent = 0;
    let totalAdded = 0;

    wallet.transactions.forEach((tx) => {
      if (tx.type === 'credit') {
        totalAdded += tx.amount;

        if (tx.note?.toLowerCase().includes('refund')) {
          totalRefunds += tx.amount;
        }
      }

      if (tx.type === 'debit') {
        totalSpent += tx.amount;
      }
    });

    const totalTransactions = wallet.transactions.length;
    const totalPages = Math.ceil(totalTransactions / limit);

    const paginatedTransactions = wallet.transactions
      .slice()
      .reverse()
      .slice(skip, skip + limit);

    wallet.transactions = paginatedTransactions;

    sendApiResponse(res, 'wallet', {
      wallet,
      totalRefunds,
      totalSpent,
      totalAdded,
      currentPage: page,
      totalPages,
    });
  } catch (err) {
    console.error('Wallet Load Error:', err);
    sendApiRedirect(req, res, '/pageerror', HttpStatus.BAD_REQUEST);
  }
};

export const razorpayOrderCreate = async (req: Request, res: Response): Promise<void> => {
  try {
    const { amount } = req.body as Partial<CreateWalletOrderBody>;
    if (!amount || amount <= 0) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Invalid amount' });
      return;
    }

    const order = await razorpay.orders.create({
      amount: amount * 100,
      currency: 'INR',
      receipt: `wallet_${Date.now()}`,
    });

    res.status(HttpStatus.OK).json({ success: true, order });
  } catch (err) {
    console.log(err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const walletVerify = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false });
      return;
    }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      amount,
    } = req.body as Partial<VerifyWalletPaymentBody>;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false });
      return;
    }

    const sign = `${razorpay_order_id}|${razorpay_payment_id}`;

    const expectedSign = crypto
      .createHmac('sha256', process.env.RAZO_KEY_SECRET ?? '')
      .update(sign)
      .digest('hex');

    if (expectedSign !== razorpay_signature) {
      res.json({ success: false });
      return;
    }

    await creditWallet({
      userId,
      amount: Number(amount),
      note: 'Wallet top-up',
      paymentId: razorpay_payment_id,
      source: 'topup',
    });

    res.status(HttpStatus.OK).json({ success: true });
  } catch (err) {
    console.log(err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const walletPayment = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const cached = await getPaymentState(userId);
    if (!cached) {
      res.json({
        success: false,
        message: 'Payment session expired',
      });
      return;
    }

    const payableAmount = Number(cached.payableAmount);

    if (!Number.isFinite(payableAmount) || payableAmount <= 0) {
      res.json({
        success: false,
        message: 'Invalid payable amount',
      });
      return;
    }

    const wallet = await walletRepository.findByUserId(userId);
    if (!wallet || wallet.balance < payableAmount) {
      res.json({
        success: false,
        message: 'Insufficient wallet balance',
      });
      return;
    }

    await debitWallet({
      userId,
      amount: payableAmount,
      note: 'Order payment via wallet',
      paymentId: `WALLET-${Date.now()}`,
    });

    req.session.paymentSuccess = true;
    req.session.razorpayPaymentId = null;

    res.status(HttpStatus.OK).json({ success: true });
  } catch (error) {
    console.error('Wallet Payment Error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Wallet payment failed',
    });
  }
};
