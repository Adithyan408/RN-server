import { z } from 'zod';

export const keralaDistrictSchema = z.enum([
  'Thiruvananthapuram',
  'Kollam',
  'Pathanamthitta',
  'Alappuzha',
  'Kottayam',
  'Idukki',
  'Ernakulam',
  'Thrissur',
  'Palakkad',
  'Malappuram',
  'Kozhikode',
  'Wayanad',
  'Kannur',
  'Kasaragod',
]);

export const addressBodySchema = z.object({
  addressLabel: z.enum(['Home', 'Office', 'Other']).default('Home'),
  houseName: z.string().trim().min(1, 'House name is required'),
  houseNumber: z.coerce.number().optional(),
  street: z.string().trim().optional(),
  post: z.string().trim().min(1, 'Post is required'),
  district: keralaDistrictSchema,
  state: z.string().trim().min(1, 'State is required'),
  pincode: z.coerce.number().int().min(100000).max(999999),
  phone: z.string().trim().regex(/^[0-9]{10}$/, 'Invalid phone number'),
  altPhone: z.string().trim().regex(/^[0-9]{10}$/, 'Invalid alternate phone number'),
});

export const addressIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Address ID is required'),
});

export const selectAddressBodySchema = z.object({
  addressId: z.string().trim().min(1, 'Address ID is required'),
});

export type AddressBodyInput = z.infer<typeof addressBodySchema>;
export type AddressIdParamInput = z.infer<typeof addressIdParamSchema>;
export type SelectAddressBodyInput = z.infer<typeof selectAddressBodySchema>;
