import type { Request, Response } from 'express';
import {
  emailUpdate,
  forgotEmail,
  forgotPassword,
  forgotVerify,
  passwordChange,
  passwordSet,
  passwordVerify,
  profileImage,
  profileImageDelete,
  resetPassword,
  resetPasswordPost,
  updateProfile,
  verifyEmailUpdate,
} from './profile.service.js';

export const getForgotPassword = async (req: Request, res: Response): Promise<void> => {
  await forgotPassword(req, res);
};

export const forgotEmailValid = async (req: Request, res: Response): Promise<void> => {
  await forgotEmail(req, res);
};

export const forgotVerifyOtp = async (req: Request, res: Response): Promise<void> => {
  await forgotVerify(req, res);
};

export const getResetPassword = async (req: Request, res: Response): Promise<void> => {
  await resetPassword(req, res);
};

export const postResetPassword = async (req: Request, res: Response): Promise<void> => {
  await resetPasswordPost(req, res);
};

export const profileUpdate = async (req: Request, res: Response): Promise<void> => {
  await updateProfile(req, res);
};

export const updateEmail = async (req: Request, res: Response): Promise<void> => {
  await emailUpdate(req, res);
};

export const updateVerifyEmail = async (req: Request, res: Response): Promise<void> => {
  await verifyEmailUpdate(req, res);
};

export const setPassword = async (req: Request, res: Response): Promise<void> => {
  await passwordSet(req, res);
};

export const verifyPassword = async (req: Request, res: Response): Promise<void> => {
  await passwordVerify(req, res);
};

export const changePassword = async (req: Request, res: Response): Promise<void> => {
  await passwordChange(req, res);
};

export const uploadProfileImage = async (req: Request, res: Response): Promise<void> => {
  await profileImage(req, res);
};

export const deleteProfileImage = async (req: Request, res: Response): Promise<void> => {
  await profileImageDelete(req, res);
};
