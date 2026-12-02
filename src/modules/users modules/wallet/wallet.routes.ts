import express from 'express';
import { userAuth } from '../../../middlewares/auth.js';
import {
  createWalletRazorpayOrder,
  payWithWallet,
  verifyWalletRazorpayPayment,
  walletLoad,
} from './wallet.controller.js';

export const router = express.Router();

router.get('/wallet', userAuth, walletLoad);
router.post('/wallet/create-razorpay-order', userAuth, createWalletRazorpayOrder);
router.post('/wallet/verify-razorpay-payment', userAuth, verifyWalletRazorpayPayment);
router.post('/pay-with-wallet', userAuth, payWithWallet);

export default router;
