import type { Request, Response } from 'express';
import {
  createRazorpayOrder,
  loadPayment,
  orderPlaced,
  paymentFailed,
  postCoupon,
  postRemoveCoupon,
  savePaymentMethod,
  verifyRazorpayPayment,
} from './payment.service.js';
import { retryPayment, verifyRetryPayment } from './paymentAttempt.service.js';

export const getPayment = async (req: Request, res: Response): Promise<void> => {
  await loadPayment(req, res);
};

export const applyCoupon = async (req: Request, res: Response): Promise<void> => {
  await postCoupon(req, res);
};

export const loadPlace = async (req: Request, res: Response): Promise<void> => {
  await orderPlaced(req, res);
};

export const loadFailed = async (req: Request, res: Response): Promise<void> => {
  await paymentFailed(req, res);
};

export const removeCoupon = async (req: Request, res: Response): Promise<void> => {
  await postRemoveCoupon(req, res);
};

export const razorpay_order = async (req: Request, res: Response): Promise<void> => {
  await createRazorpayOrder(req, res);
};

export const razorpay_verify = async (req: Request, res: Response): Promise<void> => {
  await verifyRazorpayPayment(req, res);
};

export const methodSave = async (req: Request, res: Response): Promise<void> => {
  await savePaymentMethod(req, res);
};

export const paymentRetry = async (req: Request, res: Response): Promise<void> => {
  await retryPayment(req, res);
};

export const retryPaymentVerify = async (req: Request, res: Response): Promise<void> => {
  await verifyRetryPayment(req, res);
};
