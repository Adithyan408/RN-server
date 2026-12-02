import { z } from 'zod';

export const walletQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
});

export const createWalletOrderSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than 0'),
});

export const verifyWalletPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(1, 'Razorpay order ID is required'),
  razorpay_payment_id: z.string().trim().min(1, 'Razorpay payment ID is required'),
  razorpay_signature: z.string().trim().min(1, 'Razorpay signature is required'),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
});

export type WalletQueryInput = z.infer<typeof walletQuerySchema>;
export type CreateWalletOrderInput = z.infer<typeof createWalletOrderSchema>;
export type VerifyWalletPaymentInput = z.infer<typeof verifyWalletPaymentSchema>;
