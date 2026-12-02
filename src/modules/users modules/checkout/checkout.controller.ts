import type { Request, Response } from 'express';
import {
  addNewAddress,
  getCheckout,
  saveAddress,
  setSelectedAddress,
  updateCheckoutQuantity,
} from './checkout.service.js';

export const loadCheckout = async (req: Request, res: Response): Promise<void> => {
  await getCheckout(req, res);
};

export const addresChoose = (req: Request, res: Response): void => {
  setSelectedAddress(req, res);
};

export const addAddressNew = async (req: Request, res: Response): Promise<void> => {
  await addNewAddress(req, res);
};

export const postAddress = async (req: Request, res: Response): Promise<void> => {
  await saveAddress(req, res);
};

export const checkoutUpdate = async (req: Request, res: Response): Promise<void> => {
  await updateCheckoutQuantity(req, res);
};
