import { z } from 'zod';

export const forgotEmailSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
});

export const forgotVerifySchema = z.object({
  otp: z.string().trim().min(1, 'OTP is required'),
});

export const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(6, 'Password must be at least 6 characters long'),
    confirmPassword: z.string().min(1, 'Confirm password is required'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9]{10}$/, 'Invalid phone number')
    .optional(),
});

export const emailUpdateSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
});

export const verifyEmailUpdateSchema = z.object({
  otp: z.string().trim().min(1, 'OTP is required'),
});

export const verifyPasswordSchema = z
  .object({
    email: z.string().trim().email('Invalid email address'),
    otp: z.string().trim().min(1, 'OTP is required'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(1, 'Confirm password is required'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export type ForgotEmailInput = z.infer<typeof forgotEmailSchema>;
export type ForgotVerifyInput = z.infer<typeof forgotVerifySchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type EmailUpdateInput = z.infer<typeof emailUpdateSchema>;
export type VerifyEmailUpdateInput = z.infer<typeof verifyEmailUpdateSchema>;
export type VerifyPasswordInput = z.infer<typeof verifyPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
