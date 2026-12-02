import type { Request, Response } from 'express';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { categoryRepository } from './category.repository.js';

export const getListedCategories = async (_req: Request, res: Response): Promise<void> => {
  try {
    const categories = await categoryRepository.findListedLean();
    res.status(HttpStatus.OK).json({
      success: true,
      categories,
    });
  } catch (error) {
    console.error('Load categories error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Failed to load categories',
    });
  }
};
