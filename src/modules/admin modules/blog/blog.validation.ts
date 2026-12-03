import { z } from 'zod';

export const adminBlogIdParamSchema = z.object({
  id: z.string().trim().min(1, 'ID is required'),
});

export const adminBlogSearchQuerySchema = z.object({
  q: z.string().optional(),
});

export type AdminBlogIdParamInput = z.infer<typeof adminBlogIdParamSchema>;
export type AdminBlogSearchQueryInput = z.infer<typeof adminBlogSearchQuerySchema>;
