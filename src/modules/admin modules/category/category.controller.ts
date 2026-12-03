import type { Request, Response } from 'express';
import {
  categoryDelete,
  categoryLoad,
  getCategory,
  getEditCategory,
  getListCategory,
  getunlistCategory,
  postCategory,
  postEditCategory,
} from './category.service.js';

export const categoryInfo = async (req: Request, res: Response): Promise<void> => {
  await categoryLoad(req, res);
};

export const addCategory = async (req: Request, res: Response): Promise<void> => {
  await postCategory(req, res);
};

export const categoryAdd = async (req: Request, res: Response): Promise<void> => {
  await getCategory(req, res);
};

export const listCategory = async (req: Request, res: Response): Promise<void> => {
  await getListCategory(req, res);
};

export const unlistCategory = async (req: Request, res: Response): Promise<void> => {
  await getunlistCategory(req, res);
};

export const geteditCategory = async (req: Request, res: Response): Promise<void> => {
  await getEditCategory(req, res);
};

export const editCategory = async (req: Request, res: Response): Promise<void> => {
  await postEditCategory(req, res);
};

export const deleteCategory = async (req: Request, res: Response): Promise<void> => {
  await categoryDelete(req, res);
};
