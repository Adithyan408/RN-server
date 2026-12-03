import type { Request, Response } from 'express';
import {
  imageCropper,
  loadEditProducts,
  loadFilteredProducts,
  loadProductsAdd,
  postEditProducts,
  postProducts,
  productDelete,
  productList,
  productUnlist,
} from './product.service.js';

export const getProductsAdd = async (req: Request, res: Response): Promise<void> => {
  await loadProductsAdd(req, res);
};

export const productsAdd = async (req: Request, res: Response): Promise<void> => {
  await postProducts(req, res);
};

export const geteditProduct = async (req: Request, res: Response): Promise<void> => {
  await loadEditProducts(req, res);
};

export const editProduct = async (req: Request, res: Response): Promise<void> => {
  await postEditProducts(req, res);
};

export const listProduct = async (req: Request, res: Response): Promise<void> => {
  await productList(req, res);
};

export const unlistProduct = async (req: Request, res: Response): Promise<void> => {
  await productUnlist(req, res);
};

export const deleteProduct = async (req: Request, res: Response): Promise<void> => {
  await productDelete(req, res);
};

export const getFilteredProducts = async (req: Request, res: Response): Promise<void> => {
  await loadFilteredProducts(req, res);
};

export const imageUpload = async (req: Request, res: Response): Promise<void> => {
  await imageCropper(req, res);
};
