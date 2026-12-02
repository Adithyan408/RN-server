import { z } from 'zod';

export const orderIdParamSchema = z.object({
  orderId: z.string().trim().min(1, 'Order ID is required'),
});

export const orderItemParamsSchema = z.object({
  orderId: z.string().trim().min(1, 'Order ID is required'),
  itemId: z.string().trim().min(1, 'Item ID is required'),
});

export const returnOrderBodySchema = z.object({
  returnReason: z.string().trim().min(1, 'Return reason is required'),
});

export const orderSearchQuerySchema = z.object({
  search: z.string().optional(),
});

export type OrderIdParamInput = z.infer<typeof orderIdParamSchema>;
export type OrderItemParamsInput = z.infer<typeof orderItemParamsSchema>;
export type ReturnOrderBodyInput = z.infer<typeof returnOrderBodySchema>;
export type OrderSearchQueryInput = z.infer<typeof orderSearchQuerySchema>;
