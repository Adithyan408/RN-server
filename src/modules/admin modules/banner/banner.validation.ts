import { z } from 'zod';

export const bannerListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  search: z.string().trim().optional(),
});

export const bannerFormSchema = z.object({
  title: z.string().trim().min(1, 'Banner title is required.'),
  startDate: z.string().min(1, 'Start Date is required.'),
  endDate: z.string().min(1, 'End Date is required.'),
  status: z.string().min(1, 'Please select a banner status.'),
  existingImage: z.string().optional(),
});

export const bannerIdQuerySchema = z.object({
  id: z.string().trim().min(1, 'Banner ID is required'),
});

export type BannerListQueryInput = z.infer<typeof bannerListQuerySchema>;
export type BannerFormInput = z.infer<typeof bannerFormSchema>;
export type BannerIdQueryInput = z.infer<typeof bannerIdQuerySchema>;
