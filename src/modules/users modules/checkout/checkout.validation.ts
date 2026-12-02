import { z } from 'zod';
import { addressBodySchema } from '../address/address.validation.js';

export const selectAddressSchema = z.object({
  addressId: z.string().trim().min(1, 'Address ID is required'),
});

export const checkoutAddressSchema = addressBodySchema;

export const saveCheckoutAddressSchema = addressBodySchema.extend({
  addressId: z.string().trim().optional(),
});

export const updateCheckoutQtySchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
});

export type SelectAddressInput = z.infer<typeof selectAddressSchema>;
export type CheckoutAddressInput = z.infer<typeof checkoutAddressSchema>;
export type SaveCheckoutAddressInput = z.infer<typeof saveCheckoutAddressSchema>;
export type UpdateCheckoutQtyInput = z.infer<typeof updateCheckoutQtySchema>;
