import { z } from 'zod';

export const applyCouponSchema = z.object({
  coupon: z.string().trim().min(1, 'Coupon code is required'),
});

export const verifyRazorpaySchema = z.object({
  razorpay_order_id: z.string().trim().min(1, 'Razorpay order ID is required'),
  razorpay_payment_id: z.string().trim().min(1, 'Razorpay payment ID is required'),
  razorpay_signature: z.string().trim().min(1, 'Razorpay signature is required'),
});

export const savePaymentMethodSchema = z.object({
  method: z.enum(['COD', 'Razorpay', 'WALLET']),
});

export const retryPaymentParamSchema = z.object({
  attemptId: z.string().trim().min(1, 'Attempt ID is required'),
});

export const verifyRetryPaymentSchema = z.object({
  attemptId: z.string().trim().min(1, 'Attempt ID is required'),
  razorpay_order_id: z.string().trim().min(1, 'Razorpay order ID is required'),
  razorpay_payment_id: z.string().trim().min(1, 'Razorpay payment ID is required'),
  razorpay_signature: z.string().trim().min(1, 'Razorpay signature is required'),
});

export type ApplyCouponInput = z.infer<typeof applyCouponSchema>;
export type VerifyRazorpayInput = z.infer<typeof verifyRazorpaySchema>;
export type SavePaymentMethodInput = z.infer<typeof savePaymentMethodSchema>;
export type RetryPaymentParamInput = z.infer<typeof retryPaymentParamSchema>;
export type VerifyRetryPaymentInput = z.infer<typeof verifyRetryPaymentSchema>;
