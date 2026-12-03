import { z } from 'zod';

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const dashboardQuerySchema = z.object({
  filter: z.enum(['today', 'week', 'month', 'year', 'custom']).optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type DashboardQueryInput = z.infer<typeof dashboardQuerySchema>;
