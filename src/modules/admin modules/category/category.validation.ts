import { z } from 'zod';

export const adminCategoryListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  search: z.string().optional(),
});

export const adminCategoryBodySchema = z.object({
  categoryName: z.string().trim().min(1, 'Category name is required'),
  isOffer: z.enum(['true', 'false']).optional(),
  discountValue: z.coerce.number().min(0).max(95).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const adminCategoryIdQuerySchema = z.object({
  id: z.string().trim().min(1, 'Category ID is required'),
  page: z.coerce.number().int().min(1).optional(),
});

export type AdminCategoryListQueryInput = z.infer<typeof adminCategoryListQuerySchema>;
export type AdminCategoryBodyInput = z.infer<typeof adminCategoryBodySchema>;
export type AdminCategoryIdQueryInput = z.infer<typeof adminCategoryIdQuerySchema>;
