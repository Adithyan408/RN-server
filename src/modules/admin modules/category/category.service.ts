import type { Request, Response } from 'express';
import type { QueryFilter } from 'mongoose';
import { ERROR_MESSAGES } from '../../../shared/constants/errorMessages.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { invalidateCatalogCache } from '../../../shared/utils/catalogCache.js';
import { adminCategoryRepository } from './category.repository.js';
import type {
  AdminCategoryBody,
  AdminCategoryIdQuery,
  AdminCategoryListQuery,
  ICategory,
  ICategoryOffer,
} from './category.types.js';

const normalizeCategoryName = (name: string): string => {
  return name.toLowerCase().replace(/\s+/g, '').trim();
};

const buildOfferPayload = (
  isOffer?: string,
  discountValue?: string | number,
  startDate?: string,
  endDate?: string,
): ICategoryOffer => {
  const offerEnabled = isOffer === 'true';
  return {
    isOffer: offerEnabled,
    discountValue: offerEnabled ? Number(discountValue) : 0,
    startDate: offerEnabled && startDate ? new Date(startDate) : null,
    endDate: offerEnabled && endDate ? new Date(endDate) : null,
  };
};

export const categoryLoad = async (req: Request, res: Response): Promise<void> => {
  try {
    const queryParams = req.query as AdminCategoryListQuery;
    const page = Number.parseInt(queryParams.page ?? '', 10) || 1;
    const limit = 4;
    const skip = (page - 1) * limit;
    const search = typeof queryParams.search === 'string' ? queryParams.search : '';

    const query: QueryFilter<ICategory> = {};
    if (search.trim() !== '') {
      query.categoryName = { $regex: search, $options: 'i' };
    }

    const [categoryData, totalCategories] = await Promise.all([
      adminCategoryRepository.findPaginated(query, skip, limit),
      adminCategoryRepository.count(query),
    ]);

    const totalPages = Math.ceil(totalCategories / limit);

    sendApiResponse(res, 'category', {
      data: categoryData,
      currentPage: page,
      totalPages,
      totalCategories,
      limit,
      search,
    });
  } catch {
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const postCategory = async (req: Request, res: Response): Promise<void> => {
  const { categoryName, isOffer, discountValue, startDate, endDate } =
    req.body as Partial<AdminCategoryBody>;

  try {
    if (!categoryName) {
      sendApiResponse(
        res,
        'addCategory',
        {
          errorMessage: 'Both category name and number are required.',
          category: { categoryName },
        },
        HttpStatus.BAD_REQUEST,
      );
      return;
    }

    const normalizedName = normalizeCategoryName(categoryName);
    const existingCategory = await adminCategoryRepository.findByNormalizedName(normalizedName);

    if (existingCategory) {
      sendApiResponse(
        res,
        'addCategory',
        {
          errorMessage: 'Category already exists.',
          category: { categoryName },
        },
        HttpStatus.BAD_REQUEST,
      );
      return;
    }

    await adminCategoryRepository.create({
      categoryName: categoryName.trim(),
      normalizedName,
      offer: buildOfferPayload(isOffer, discountValue, startDate, endDate),
    });
    await invalidateCatalogCache();

    const limit = 4;
    const page = 1;
    const skip = (page - 1) * limit;

    const [categories, totalCategories] = await Promise.all([
      adminCategoryRepository.findPaginated({}, skip, limit),
      adminCategoryRepository.count({}),
    ]);

    const totalPages = Math.ceil(totalCategories / limit);

    sendApiResponse(res, 'category', {
      data: categories,
      currentPage: page,
      totalPages,
      totalCategories,
      status: 'added',
      limit,
      search: '',
    });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, error: 'Internal Server Error' });
  }
};

export const getCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id: categoryId } = req.query as AdminCategoryIdQuery;
    const category = categoryId ? await adminCategoryRepository.findById(categoryId) : null;
    sendApiResponse(res, 'addCategory', { category });
  } catch {
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const getListCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, page = '1' } = req.query as AdminCategoryIdQuery;
    if (id) {
      await adminCategoryRepository.setListedStatus(id, true);
      await invalidateCatalogCache();
    }
    sendApiRedirect(req, res, `/admin/category?page=${page}`);
  } catch {
    sendApiRedirect(req, res, '/admin/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const getunlistCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, page = '1' } = req.query as AdminCategoryIdQuery;
    if (id) {
      await adminCategoryRepository.setListedStatus(id, false);
      await invalidateCatalogCache();
    }
    sendApiRedirect(req, res, `/admin/category?page=${page}`);
  } catch {
    sendApiRedirect(req, res, '/admin/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const getEditCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as AdminCategoryIdQuery;
    const category = id ? await adminCategoryRepository.findById(id) : null;

    if (!category) {
      sendApiRedirect(req, res, '/pageerror', HttpStatus.NOT_FOUND);
      return;
    }

    const formattedCategory = {
      ...category.toObject(),
      startDate: category.offer?.startDate
        ? category.offer.startDate.toISOString().split('T')[0]
        : '',
      endDate: category.offer?.endDate
        ? category.offer.endDate.toISOString().split('T')[0]
        : '',
    };

    sendApiResponse(res, 'editCategory', { category: formattedCategory });
  } catch (error) {
    console.log(error);
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const postEditCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as AdminCategoryIdQuery;
    const { categoryName, isOffer, discountValue, startDate, endDate } =
      req.body as Partial<AdminCategoryBody>;

    if (!id || !categoryName) {
      sendApiRedirect(req, res, '/pageerror', HttpStatus.BAD_REQUEST);
      return;
    }

    const normalizedName = normalizeCategoryName(categoryName);
    const existingCategory = await adminCategoryRepository.findByNormalizedName(
      normalizedName,
      id,
    );

    if (existingCategory) {
      const category = await adminCategoryRepository.findById(id);
      sendApiResponse(
        res,
        'editCategory',
        {
          errorMessage: 'Category already exists.',
          category: {
            ...(category ? category.toObject() : {}),
            categoryName,
            startDate: category?.offer?.startDate
              ? category.offer.startDate.toISOString().split('T')[0]
              : '',
            endDate: category?.offer?.endDate
              ? category.offer.endDate.toISOString().split('T')[0]
              : '',
          },
        },
        HttpStatus.BAD_REQUEST,
      );
      return;
    }

    const updatedCategory = await adminCategoryRepository.updateById(id, {
      categoryName: categoryName.trim(),
      normalizedName,
      offer: buildOfferPayload(isOffer, discountValue, startDate, endDate),
    });

    if (updatedCategory) {
      await invalidateCatalogCache();
      sendApiRedirect(req, res, '/admin/category?status=updated');
    } else {
      res
        .status(HttpStatus.NOT_FOUND)
        .json({ success: false, message: ERROR_MESSAGES.SERVER.INTERNAL_ERROR });
    }
  } catch (error) {
    console.error(error);
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const categoryDelete = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as AdminCategoryIdQuery;

    if (!id) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Category ID not provided' });
      return;
    }

    const deletedCategory = await adminCategoryRepository.deleteById(id);

    if (!deletedCategory) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'Category not found' });
      return;
    }

    await invalidateCatalogCache();
    sendApiRedirect(req, res, '/admin/category?deleted=true&status=deleted');
  } catch {
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};
