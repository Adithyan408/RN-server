import { z } from 'zod';

export const addToCartSchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required'),
});

export const updateCartQtySchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(10),
});

export const removeCartQuerySchema = z.object({
  id: z.string().trim().min(1, 'Product ID is required'),
});

export type AddToCartInput = z.infer<typeof addToCartSchema>;
export type UpdateCartQtyInput = z.infer<typeof updateCartQtySchema>;
export type RemoveCartQueryInput = z.infer<typeof removeCartQuerySchema>;
