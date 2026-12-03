import type {} from 'express-session';
import type { Types } from 'mongoose';

export interface SessionUser {
  _id: Types.ObjectId | string;
  id?: string | undefined;
  name?: string | undefined;
  profileImage?: string | null | undefined;
}

export interface SessionOtpObject {
  code: string;
  expiresAt: number;
}

export interface SessionSignupData {
  name?: string | undefined;
  email: string;
  password?: string | undefined;
  referredBy?: string | null | undefined;
}

export interface SessionStatusMessage {
  type: string;
  message: string;
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface HttpError extends Error {
  statusCode?: number;
}

declare module 'express-session' {
  interface SessionData {
    user?: SessionUser | string | null | undefined;
    admin?: boolean | SessionUser | string | null | undefined;
    adminData?: SessionUser | null | undefined;
    inPaymentFlow?: boolean | undefined;
    selectedAddressId?: string | null | undefined;
    userOtp?: string | SessionOtpObject | null | undefined;
    userData?: SessionSignupData | null | undefined;
    userEmail?: string | null | undefined;
    emailOtp?: string | null | undefined;
    newEmail?: string | null | undefined;
    paymentSuccess?: boolean | null | undefined;
    razorpayPaymentId?: string | null | undefined;
    discountValue?: number | null | undefined;
    payableAmount?: number | null | undefined;
    appliedCoupon?: string | null | undefined;
    message?: string | null | undefined;
    status?: string | SessionStatusMessage | null | undefined;
  }
}

declare global {
  namespace Express {
    interface User {
      _id?: Types.ObjectId | string | undefined;
      id: string;
      isBlocked?: boolean | undefined;
    }

    interface Locals {
      user?: object | null | undefined;
      breadcrumbs?: BreadcrumbItem[] | undefined;
      cartCount?: number | undefined;
    }
  }
}
