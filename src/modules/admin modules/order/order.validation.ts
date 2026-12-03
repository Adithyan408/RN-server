import { z } from 'zod';

export const adminOrderListQuerySchema = z.object({
  search: z.string().optional(),
  status: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
});

export const adminUpdateOrderStatusSchema = z.object({
  status: z.enum(['processing', 'partially_cancelled', 'cancelled', 'completed']),
});

export const adminUpdateItemStatusSchema = z.object({
  status: z.enum(['ordered', 'placed', 'shipped', 'delivered', 'cancelled', 'returned']),
});

export const adminRejectReturnSchema = z.object({
  note: z.string().trim().min(1, 'Rejection note is required'),
});

export type AdminOrderListQueryInput = z.infer<typeof adminOrderListQuerySchema>;
export type AdminUpdateOrderStatusInput = z.infer<typeof adminUpdateOrderStatusSchema>;
export type AdminUpdateItemStatusInput = z.infer<typeof adminUpdateItemStatusSchema>;
export type AdminRejectReturnInput = z.infer<typeof adminRejectReturnSchema>;
