import { z } from 'zod';

export const wishlistProductBodySchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required'),
});

export type WishlistProductBodyInput = z.infer<typeof wishlistProductBodySchema>;
