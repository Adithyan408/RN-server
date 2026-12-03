import type { Request, Response } from 'express';
import type { QueryFilter } from 'mongoose';
import { ERROR_MESSAGES } from '../../../shared/constants/errorMessages.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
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

    res.render('category', {
      data: categoryData,
      currentPage: page,
      totalPages,
      totalCategories,
      limit,
      search,
    });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/pageerror');
  }
};

export const postCategory = async (req: Request, res: Response): Promise<void> => {
  const { categoryName, isOffer, discountValue, startDate, endDate } =
    req.body as Partial<AdminCategoryBody>;

  try {
    if (!categoryName) {
      res.status(HttpStatus.NOT_FOUND).render('addCategory', {
        errorMessage: 'Both category name and number are required.',
        category: { categoryName },
      });
      return;
    }

    const normalizedName = normalizeCategoryName(categoryName);
    const existingCategory = await adminCategoryRepository.findByNormalizedName(normalizedName);

    if (existingCategory) {
      res.status(HttpStatus.BAD_REQUEST).render('addCategory', {
        errorMessage: 'Category already exists.',
        category: { categoryName },
      });
      return;
    }

    await adminCategoryRepository.create({
      categoryName: categoryName.trim(),
      normalizedName,
      offer: buildOfferPayload(isOffer, discountValue, startDate, endDate),
    });

    const limit = 4;
    const page = 1;
    const skip = (page - 1) * limit;

    const [categories, totalCategories] = await Promise.all([
      adminCategoryRepository.findPaginated({}, skip, limit),
      adminCategoryRepository.count({}),
    ]);

    const totalPages = Math.ceil(totalCategories / limit);

    res.render('category', {
      data: categories,
      currentPage: page,
      totalPages,
      totalCategories,
      status: 'added',
      limit,
      search: '',
    });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ error: 'Internal Server Error' });
  }
};

export const getCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id: categoryId } = req.query as AdminCategoryIdQuery;
    const category = categoryId ? await adminCategoryRepository.findById(categoryId) : null;
    res.render('addCategory', { category });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/pageerror');
  }
};

export const getListCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, page = '1' } = req.query as AdminCategoryIdQuery;
    if (id) {
      await adminCategoryRepository.setListedStatus(id, true);
    }
    res.redirect(`/admin/category?page=${page}`);
  } catch {
    res.redirect('/admin/pageerror');
  }
};

export const getunlistCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, page = '1' } = req.query as AdminCategoryIdQuery;
    if (id) {
      await adminCategoryRepository.setListedStatus(id, false);
    }
    res.redirect(`/admin/category?page=${page}`);
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/admin/pageerror');
  }
};

export const getEditCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as AdminCategoryIdQuery;
    const category = id ? await adminCategoryRepository.findById(id) : null;

    if (!category) {
      res.status(HttpStatus.NOT_FOUND).redirect('/pageerror');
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

    res.render('editCategory', { category: formattedCategory });
  } catch (error) {
    console.log(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/pageerror');
  }
};

export const postEditCategory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as AdminCategoryIdQuery;
    const { categoryName, isOffer, discountValue, startDate, endDate } =
      req.body as Partial<AdminCategoryBody>;

    if (!id || !categoryName) {
      res.status(HttpStatus.BAD_REQUEST).redirect('/pageerror');
      return;
    }

    const normalizedName = normalizeCategoryName(categoryName);
    const existingCategory = await adminCategoryRepository.findByNormalizedName(
      normalizedName,
      id,
    );

    if (existingCategory) {
      const category = await adminCategoryRepository.findById(id);
      res.status(HttpStatus.BAD_REQUEST).render('editCategory', {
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
      });
      return;
    }

    const updatedCategory = await adminCategoryRepository.updateById(id, {
      categoryName: categoryName.trim(),
      normalizedName,
      offer: buildOfferPayload(isOffer, discountValue, startDate, endDate),
    });

    if (updatedCategory) {
      res.redirect('/admin/category?status=updated');
    } else {
      res.json({ message: ERROR_MESSAGES.SERVER.INTERNAL_ERROR });
    }
  } catch (error) {
    console.error(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/pageerror');
  }
};

export const categoryDelete = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as AdminCategoryIdQuery;

    if (!id) {
      res.status(HttpStatus.BAD_REQUEST).send('Category ID not provided');
      return;
    }

    const deletedCategory = await adminCategoryRepository.deleteById(id);

    if (!deletedCategory) {
      res.status(HttpStatus.NOT_FOUND).send('Category not found');
      return;
    }

    res.redirect('/admin/category?deleted=true&status=deleted');
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/pageerror');
  }
};
