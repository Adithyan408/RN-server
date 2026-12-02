import { z } from 'zod';

export const homeQuerySchema = z.object({
  category: z.string().trim().optional(),
  min: z.union([z.string(), z.array(z.string())]).optional(),
  max: z.union([z.string(), z.array(z.string())]).optional(),
  sort: z
    .enum(['priceAsc', 'priceDesc', 'nameAsc', 'nameDesc', 'newest', 'oldest'])
    .optional(),
  languages: z.union([z.string(), z.array(z.string())]).optional(),
  page: z.string().optional(),
});

export const productDetailsQuerySchema = z.object({
  id: z.string().trim().min(1, 'Product ID is required'),
  page: z.string().optional(),
});

export const productIdParamSchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required'),
});

export const liveSearchQuerySchema = z.object({
  q: z.string().optional(),
});

export type HomeQueryInput = z.infer<typeof homeQuerySchema>;
export type ProductDetailsQueryInput = z.infer<typeof productDetailsQuerySchema>;
export type ProductIdParamInput = z.infer<typeof productIdParamSchema>;
export type LiveSearchQueryInput = z.infer<typeof liveSearchQuerySchema>;
