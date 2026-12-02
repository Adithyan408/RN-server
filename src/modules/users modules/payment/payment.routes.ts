import express from 'express';
import { userAuth } from '../../../middlewares/auth.js';
import {
  applyCoupon,
  getPayment,
  loadFailed,
  loadPlace,
  methodSave,
  paymentRetry,
  razorpay_order,
  razorpay_verify,
  removeCoupon,
  retryPaymentVerify,
} from './payment.controller.js';

export const router = express.Router();

router.get('/checkout/payment', userAuth, getPayment);
router.post('/apply-coupon', userAuth, applyCoupon);
router.post('/remove-coupon', userAuth, removeCoupon);
router.post('/save-payment-method', userAuth, methodSave);
router.post('/create-razorpay-order', userAuth, razorpay_order);
router.post('/verify-razorpay-payment', userAuth, razorpay_verify);
router.post('/place-order', userAuth, loadPlace);
router.get('/place-order', userAuth, loadPlace);
router.get('/payment-failed', userAuth, loadFailed);
router.post('/payment/retry/:attemptId', userAuth, paymentRetry);
router.post('/payment/retry-verify', userAuth, retryPaymentVerify);

export default router;
