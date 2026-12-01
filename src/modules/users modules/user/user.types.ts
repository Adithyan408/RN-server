import type {} from 'express-session';
import type { HydratedDocument, Types } from 'mongoose';

export type UserStatus = 'ACTIVE' | 'INACTIVE';

export interface ISearchHistoryItem {
  category?: Types.ObjectId;
  author?: string;
  searchOn?: Date;
}

export interface IUser {
  name: string;
  email: string;
  profileImage: string | null;
  phone: string | null;
  googleId?: string;
  password?: string;
  newPassword?: string;
  isBlocked: boolean;
  isAdmin: boolean;
  status: UserStatus;
  cart: Types.ObjectId[];
  orderHistory: Types.ObjectId[];
  searchHistory: ISearchHistoryItem[];
  savedBlogs: Types.ObjectId[];
  referralCode: string;
  referredBy: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type UserDocument = HydratedDocument<IUser>;

export type UserLean = IUser & {
  _id: Types.ObjectId;
};

export interface CreateUserInput {
  name: string;
  email: string;
  password?: string;
  googleId?: string;
  referredBy?: string | null;
}

export interface LoginBody {
  email: string;
  password: string;
}

export interface SignupBody {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  referralCode?: string;
}

export interface OtpVerifyBody {
  otp: string;
}

export interface ResendOtpBody {
  name?: string;
  email?: string;
}

export interface VerifyQuery {
  forgot?: string;
  email?: string;
}

export interface SessionUser {
  _id: Types.ObjectId | string;
}

export interface SessionSignupData {
  name: string;
  email: string;
  password: string;
  referredBy: string | null;
}

export const HttpStatus = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
} as const;

export type HttpStatusCode = (typeof HttpStatus)[keyof typeof HttpStatus];

declare module 'express-session' {
  interface SessionData {
    user?: SessionUser | null | undefined;
    userOtp?: string | null | undefined;
    userData?: SessionSignupData | null | undefined;
    message?: string | null | undefined;
    status?: string | null | undefined;
  }
}
