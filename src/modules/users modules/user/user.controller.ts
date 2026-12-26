import type { NextFunction, Request, Response } from 'express';
import passport from '../../../config/passport.js';
import {
  authGoogle,
  getLogin,
  getSessionStatus,
  getSignup,
  logoutLoad,
  notfound,
  otpResend,
  otpVerify,
  postLogin,
  postSignup,
  profileLoad,
  verifyLoad,
} from './user.service.js';

export const loadNotFound = async (req: Request, res: Response): Promise<void> => {
  await notfound(req, res);
};

export const loadSigup = async (req: Request, res: Response): Promise<void> => {
  await getSignup(req, res);
};

export const loadLogin = async (req: Request, res: Response): Promise<void> => {
  await getLogin(req, res);
};

export const login = async (req: Request, res: Response): Promise<void> => {
  await postLogin(req, res);
};

export const signup = async (req: Request, res: Response): Promise<void> => {
  await postSignup(req, res);
};

export const verifyOtp = async (req: Request, res: Response): Promise<void> => {
  await otpVerify(req, res);
};

export const loadVerify = async (req: Request, res: Response): Promise<void> => {
  await verifyLoad(req, res);
};

export const resendOtp = async (req: Request, res: Response): Promise<void> => {
  await otpResend(req, res);
};

export const googleAuth = passport.authenticate('google', {
  scope: ['profile', 'email'],
});

export const googleAuthCallback = (req: Request, res: Response, next: NextFunction): void => {
  authGoogle(req, res, next);
};

export const sessionStatus = (req: Request, res: Response): void => {
  getSessionStatus(req, res);
};

export const loadProfile = async (req: Request, res: Response): Promise<void> => {
  await profileLoad(req, res);
};

export const logout = (req: Request, res: Response): void => {
  logoutLoad(req, res);
};
