import { z } from 'zod';

export const couponListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().optional(),
});

export const addCouponSchema = z.object({
  code: z.string().trim().min(1, 'Coupon code is required'),
  discount: z.coerce.number().positive().max(100),
  start: z.string().optional(),
  expiry: z.string().min(1, 'Expiry date is required'),
  minPurchase: z.coerce.number().min(0).optional(),
  maxDiscount: z.coerce.number().min(0).optional(),
});

export const updateCouponSchema = addCouponSchema.extend({
  id: z.string().trim().min(1, 'Coupon ID is required'),
});

export const couponIdQuerySchema = z.object({
  id: z.string().trim().min(1, 'Coupon ID is required'),
});

export type CouponListQueryInput = z.infer<typeof couponListQuerySchema>;
export type AddCouponInput = z.infer<typeof addCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
export type CouponIdQueryInput = z.infer<typeof couponIdQuerySchema>;
