import type { Request, Response } from 'express';
import {
  addcart,
  cartRemove,
  loadCart,
  updateCartQuantity,
  validateCartBeforeCheckout,
} from './cart.service.js';

export const getCart = async (req: Request, res: Response): Promise<void> => {
  await loadCart(req, res);
};

export const postCart = async (req: Request, res: Response): Promise<void> => {
  await addcart(req, res);
};

export const removeCart = async (req: Request, res: Response): Promise<void> => {
  await cartRemove(req, res);
};

export const cartUpdate = async (req: Request, res: Response): Promise<void> => {
  await updateCartQuantity(req, res);
};

export const validateCart = async (req: Request, res: Response): Promise<void> => {
  await validateCartBeforeCheckout(req, res);
};
