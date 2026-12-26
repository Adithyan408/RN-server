import type { Request, Response } from 'express';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import {
  CATALOG_CACHE_TTLS,
  getCachedJson,
  setCachedJson,
} from '../../../shared/utils/catalogCache.js';
import { categoryRepository } from './category.repository.js';

export const getListedCategories = async (_req: Request, res: Response): Promise<void> => {
  try {
    const cacheKey = 'readnest:categories:listed';
    let categories = await getCachedJson(cacheKey);
    if (!categories) {
      categories = await categoryRepository.findListedLean();
      void setCachedJson(cacheKey, categories, CATALOG_CACHE_TTLS.META_SECONDS);
    }
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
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
