import { z } from 'zod';

export const customerListQuerySchema = z.object({
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
});

export const customerBlockBodySchema = z.object({
  userId: z.string().trim().min(1, 'User ID is required'),
});

export type CustomerListQueryInput = z.infer<typeof customerListQuerySchema>;
export type CustomerBlockBodyInput = z.infer<typeof customerBlockBodySchema>;
