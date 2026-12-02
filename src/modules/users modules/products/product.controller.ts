import type { Request, Response } from 'express';
import {
  getProductStatus as fetchProductStatus,
  homeLoad,
  productDetails,
  searchLive,
} from './product.service.js';

export const loadHome = async (req: Request, res: Response): Promise<void> => {
  await homeLoad(req, res);
};

export const getProductsDetails = async (req: Request, res: Response): Promise<void> => {
  await productDetails(req, res);
};

export const getProductStatus = async (req: Request, res: Response): Promise<void> => {
  await fetchProductStatus(req, res);
};

export const liveSearch = async (req: Request, res: Response): Promise<void> => {
  await searchLive(req, res);
};
