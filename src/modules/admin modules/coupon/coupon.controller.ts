import type { Request, Response } from 'express';
import {
  deleteCoupon,
  loadAddCoupon,
  loadCoupon,
  postAddCoupon,
  updateCoupon,
} from './coupon.service.js';

export const getCoupon = async (req: Request, res: Response): Promise<void> => {
  await loadCoupon(req, res);
};

export const getAddCoupon = async (req: Request, res: Response): Promise<void> => {
  await loadAddCoupon(req, res);
};

export const postCouponAdd = async (req: Request, res: Response): Promise<void> => {
  await postAddCoupon(req, res);
};

export const couponUpdate = async (req: Request, res: Response): Promise<void> => {
  await updateCoupon(req, res);
};

export const couponDelete = async (req: Request, res: Response): Promise<void> => {
  await deleteCoupon(req, res);
};
