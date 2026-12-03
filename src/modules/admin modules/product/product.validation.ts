import { z } from 'zod';

export const adminProductFormSchema = z.object({
  productName: z.string().trim().min(1, 'Product Name is required.'),
  productNumber: z.union([z.string(), z.number()]).optional(),
  language: z.string().trim().min(1, 'Language is required.'),
  description: z.string().trim().min(1, 'Product Description is required.'),
  author: z.string().trim().min(1, 'Author Name is required.'),
  authorDescription: z.string().optional(),
  publisher: z.string().optional(),
  yearOfPublishing: z.coerce.number().int().optional(),
  pages: z.coerce.number().int().positive().optional(),
  regularPrice: z.coerce.number().min(0, 'Price is required.'),
  salePrice: z.coerce.number().min(0).optional(),
  stock: z.coerce.number().int().min(0, 'Stock is required.'),
  isbnNumber: z.string().optional(),
  category: z.string().trim().min(1, 'Category is required.'),
  isOffer: z.enum(['true', 'false']).optional(),
  discountValue: z.coerce.number().min(5).max(95).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const adminProductFilterQuerySchema = z.object({
  search: z.string().optional(),
  category: z.string().optional(),
  offer: z.string().optional(),
  sort: z
    .enum(['priceAsc', 'priceDesc', 'nameAsc', 'nameDesc', 'newest', 'oldest'])
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
});

export type AdminProductFormInput = z.infer<typeof adminProductFormSchema>;
export type AdminProductFilterQueryInput = z.infer<typeof adminProductFilterQuerySchema>;
