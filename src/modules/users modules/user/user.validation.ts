import { z } from 'zod';

export const signupSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required'),
    email: z.string().trim().email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(1, 'Confirm password is required'),
    referralCode: z.string().trim().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const otpVerifySchema = z.object({
  otp: z.string().trim().min(1, 'OTP is required'),
});

export const resendOtpSchema = z.object({
  name: z.string().trim().min(1).optional(),
  email: z.string().trim().email('Invalid email address').optional(),
});

export const verifyQuerySchema = z.object({
  forgot: z.string().optional(),
  email: z.string().email().optional(),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
export type ResendOtpInput = z.infer<typeof resendOtpSchema>;
export type VerifyQueryInput = z.infer<typeof verifyQuerySchema>;
