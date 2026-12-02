import type { Request, Response } from 'express';
import {
  loadWallet,
  razorpayOrderCreate,
  walletPayment,
  walletVerify,
} from './wallet.service.js';

export const walletLoad = async (req: Request, res: Response): Promise<void> => {
  await loadWallet(req, res);
};

export const createWalletRazorpayOrder = async (
  req: Request,
  res: Response,
): Promise<void> => {
  await razorpayOrderCreate(req, res);
};

export const verifyWalletRazorpayPayment = async (
  req: Request,
  res: Response,
): Promise<void> => {
  await walletVerify(req, res);
};

export const payWithWallet = async (req: Request, res: Response): Promise<void> => {
  await walletPayment(req, res);
};
