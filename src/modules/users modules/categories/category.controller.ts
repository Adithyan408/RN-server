import type { Request, Response } from 'express';
import { getListedCategories } from './category.service.js';

export const listCategories = async (req: Request, res: Response): Promise<void> => {
  await getListedCategories(req, res);
};
