import { z } from 'zod';

export const categoryNameParamSchema = z.object({
  categoryName: z.string().trim().min(1, 'Category name is required'),
});

export const categoryQuerySchema = z.object({
  listedOnly: z.enum(['true', 'false']).optional(),
});

export type CategoryNameParam = z.infer<typeof categoryNameParamSchema>;
export type CategoryQuery = z.infer<typeof categoryQuerySchema>;
