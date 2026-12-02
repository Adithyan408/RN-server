import type { Request, Response } from 'express';
import {
  addressDelete,
  geteditAddress,
  loadAddress,
  postAddress,
  saveSelectedAddress,
  updateEditAddress,
} from './address.service.js';

export const getAddress = async (req: Request, res: Response): Promise<void> => {
  await loadAddress(req, res);
};

export const addAddress = async (req: Request, res: Response): Promise<void> => {
  await postAddress(req, res);
};

export const getSingleAddress = async (req: Request, res: Response): Promise<void> => {
  await geteditAddress(req, res);
};

export const updateAddress = async (req: Request, res: Response): Promise<void> => {
  await updateEditAddress(req, res);
};

export const deleteAddress = async (req: Request, res: Response): Promise<void> => {
  await addressDelete(req, res);
};

export const selectedAddressSave = async (req: Request, res: Response): Promise<void> => {
  await saveSelectedAddress(req, res);
};
