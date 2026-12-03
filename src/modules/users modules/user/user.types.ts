import type {} from '../../../shared/interfaces/express.js';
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

export interface IReferralReward {
  referrerId: Types.ObjectId;
  referredUserId: Types.ObjectId;
  couponCode: string;
  discount: number;
  used: boolean;
  createdAt?: Date;
  usedAt?: Date;
}

export type ReferralRewardDocument = HydratedDocument<IReferralReward>;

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

