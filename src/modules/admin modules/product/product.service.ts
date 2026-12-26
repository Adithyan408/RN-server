import type { Request, Response } from 'express';
import type { QueryFilter, SortOrder } from 'mongoose';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { invalidateCatalogCache } from '../../../shared/utils/catalogCache.js';
import { adminProductRepository } from './product.repository.js';
import type {
  AdminProductFilterQuery,
  AdminProductFormBody,
  AdminProductIdQuery,
  AdminProductValidationErrors,
  IProduct,
  IProductOffer,
} from './product.types.js';

const buildProductOffer = (
  isOffer?: string,
  discountValue?: string | number,
  startDate?: string,
  endDate?: string,
): IProductOffer => {
  const offerEnabled = isOffer === 'true';
  return {
    isOffer: offerEnabled,
    discountValue: offerEnabled ? Number(discountValue) : 0,
    startDate: offerEnabled && startDate ? new Date(startDate) : null,
    endDate: offerEnabled && endDate ? new Date(endDate) : null,
  };
};

export const loadProductsAdd = async (req: Request, res: Response): Promise<void> => {
  try {
    const categories = await adminProductRepository.findListedCategories();
    const { id: productId } = req.query as AdminProductIdQuery;
    const product = productId ? await adminProductRepository.findById(productId) : null;

    sendApiResponse(res, 'addProduct', { product, categories, errors: {}, oldInput: {} });
  } catch {
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const postProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = req.body as Partial<AdminProductFormBody>;
    const {
      productName,
      productNumber,
      language,
      description,
      author,
      authorDescription,
      publisher,
      yearOfPublishing,
      pages,
      regularPrice,
      salePrice,
      stock,
      isbnNumber,
      category,
      isOffer,
      discountValue,
      startDate,
      endDate,
    } = body;

    const errors: AdminProductValidationErrors = {};
    const categories = await adminProductRepository.findListedCategories();

    const files = Array.isArray(req.files) ? req.files : [];
    const imageUrls = files.map((file) => file.path);

    if (!productName) errors.productName = 'Product Name is required.';
    if (!description) errors.description = 'Product Description is required.';
    if (!author) errors.author = 'Author Name is required.';
    if (!category) errors.category = 'Category is required.';
    if (!language) errors.language = 'Language is required.';
    if (!regularPrice) errors.regularPrice = 'Price is required.';
    if (!stock) errors.stock = 'Stock is required.';
    if (files.length < 1) errors.imageUrls = 'Image is required';

    const currentYear = new Date().getFullYear();
    if (yearOfPublishing && Number(yearOfPublishing) > currentYear) {
      errors.yearOfPublishing = 'Publishing year cannot be in the future';
    }

    const offerEnabled = isOffer === 'true';
    const discountNum = Number(discountValue);

    if (offerEnabled) {
      if (Number.isNaN(discountNum) || discountNum < 5 || discountNum > 95) {
        errors.discountValue =
          'Discount must be between 5% and 95% when offer is enabled';
      }
    }

    if (Object.keys(errors).length > 0) {
      sendApiResponse(
        res,
        'addProduct',
        {
          errors,
          categories,
          oldInput: req.body,
        },
        HttpStatus.BAD_REQUEST,
      );
      return;
    }

    await adminProductRepository.create({
      productName: productName!,
      ...(productNumber !== undefined ? { productNumber } : {}),
      category: category!,
      ...(language !== undefined ? { language } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(author !== undefined ? { author } : {}),
      ...(authorDescription !== undefined ? { authorDescription } : {}),
      ...(publisher !== undefined ? { publisher } : {}),
      ...(yearOfPublishing !== undefined ? { yearOfPublishing } : {}),
      ...(pages !== undefined ? { pages } : {}),
      regularPrice: Number(regularPrice),
      ...(salePrice !== undefined ? { salePrice: Number(salePrice) } : {}),
      stock: Number(stock),
      productImage: imageUrls,
      ...(isbnNumber !== undefined ? { isbnNumber } : {}),
      offer: buildProductOffer(isOffer, discountValue, startDate, endDate),
    });
    await invalidateCatalogCache();

    sendApiRedirect(req, res, '/admin/products?added=true&status=added');
  } catch (error) {
    console.error('Add product error:', error);
    sendApiRedirect(req, res, '/admin/products?status=error', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const loadEditProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as AdminProductIdQuery;
    const [categories, product] = await Promise.all([
      adminProductRepository.findListedCategories(),
      id ? adminProductRepository.findById(id) : Promise.resolve(null),
    ]);
    sendApiResponse(res, 'editProduct', { data: product, categories, errors: {} });
  } catch {
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const postEditProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as AdminProductIdQuery;
    if (!id) {
      sendApiRedirect(req, res, '/admin/products?status=notfound', HttpStatus.NOT_FOUND);
      return;
    }

    const existingProduct = await adminProductRepository.findById(id);
    if (!existingProduct) {
      sendApiRedirect(req, res, '/admin/products?status=notfound', HttpStatus.NOT_FOUND);
      return;
    }

    const files = Array.isArray(req.files) ? req.files : [];
    const newImageUrls = files.map((f) => f.path);

    const body = req.body as Partial<AdminProductFormBody>;
    const oldImages = Array.isArray(body.oldImages)
      ? body.oldImages
      : body.oldImages
        ? [body.oldImages]
        : [];

    const {
      productName,
      productNumber,
      category,
      language,
      description,
      author,
      authorDescription,
      publisher,
      yearOfPublishing,
      pages,
      regularPrice,
      stock,
      isbnNumber,
      isOffer,
      discountValue,
      startDate,
      endDate,
    } = body;

    const updatedFields: Partial<IProduct> = {
      ...(productName !== undefined ? { productName } : {}),
      ...(productNumber !== undefined ? { productNumber } : {}),
      ...(category !== undefined ? { category } : {}),
      ...(language !== undefined ? { language } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(author !== undefined ? { author } : {}),
      ...(authorDescription !== undefined ? { authorDescription } : {}),
      ...(publisher !== undefined ? { publisher } : {}),
      ...(yearOfPublishing !== undefined ? { yearOfPublishing } : {}),
      ...(pages !== undefined ? { pages } : {}),
      ...(regularPrice !== undefined ? { regularPrice: Number(regularPrice) } : {}),
      ...(stock !== undefined ? { stock: Number(stock) } : {}),
      ...(isbnNumber !== undefined ? { isbnNumber } : {}),
      productImage: [...oldImages, ...newImageUrls],
      offer: buildProductOffer(isOffer, discountValue, startDate, endDate),
    };

    await adminProductRepository.updateById(id, updatedFields);
    await invalidateCatalogCache();
    sendApiRedirect(req, res, '/admin/products?status=updated');
  } catch (error) {
    console.error('Update error:', error);
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const productList = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, page, search, category } = req.query as AdminProductIdQuery;
    if (id) {
      await adminProductRepository.setListedStatus(id, true);
      await invalidateCatalogCache();
    }

    sendApiRedirect(
      req,
      res,
      `/admin/products?page=${page || 1}&search=${search || ''}&category=${category || ''}`,
    );
  } catch (error) {
    console.log(error);
    sendApiRedirect(req, res, '/admin/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const productUnlist = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, page, search, category } = req.query as AdminProductIdQuery;
    if (id) {
      await adminProductRepository.setListedStatus(id, false);
      await invalidateCatalogCache();
    }

    sendApiRedirect(
      req,
      res,
      `/admin/products?page=${page || 1}&search=${search || ''}&category=${category || ''}`,
    );
  } catch (error) {
    console.log(error);
    sendApiRedirect(req, res, '/admin/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const productDelete = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as AdminProductIdQuery;

    if (!id) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Product ID not provided' });
      return;
    }

    const deletedProduct = await adminProductRepository.deleteById(id);

    if (!deletedProduct) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'Product not found' });
      return;
    }

    await invalidateCatalogCache();
    sendApiRedirect(req, res, '/admin/products?deleted=true&status=deleted');
  } catch {
    sendApiRedirect(req, res, '/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const loadFilteredProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const queryParams = req.query as AdminProductFilterQuery;
    const search = typeof queryParams.search === 'string' ? queryParams.search : '';
    const category = typeof queryParams.category === 'string' ? queryParams.category : '';
    const offer = typeof queryParams.offer === 'string' ? queryParams.offer : '';
    const sort = typeof queryParams.sort === 'string' ? queryParams.sort : '';

    const page = Number.parseInt(queryParams.page ?? '', 10) || 1;
    const limit = 10;
    const skip = (page - 1) * limit;

    const query: QueryFilter<IProduct> = {};

    if (search.trim() !== '') {
      query.$or = [
        { productName: new RegExp(search, 'i') },
        { author: new RegExp(search, 'i') },
        { language: new RegExp(search, 'i') },
      ];
    }

    if (category) {
      query.category = category;
    }

    let sortQuery: Record<string, SortOrder> = {};

    switch (sort) {
      case 'priceAsc':
        sortQuery = { regularPrice: 1 };
        break;
      case 'priceDesc':
        sortQuery = { regularPrice: -1 };
        break;
      case 'nameAsc':
        sortQuery = { productName: 1 };
        break;
      case 'nameDesc':
        sortQuery = { productName: -1 };
        break;
      case 'newest':
        sortQuery = { createdAt: -1 };
        break;
      case 'oldest':
        sortQuery = { createdAt: 1 };
        break;
      default:
        sortQuery = {};
    }

    const [data, totalProducts, categories] = await Promise.all([
      adminProductRepository.findFilteredPaginated(query, sortQuery, skip, limit),
      adminProductRepository.count(query),
      adminProductRepository.findAllCategories(),
    ]);

    const totalPages = Math.ceil(totalProducts / limit);

    sendApiResponse(res, 'products', {
      data,
      categories,
      search,
      category,
      currentPage: page,
      totalPages,
      offer,
      sort,
    });
  } catch {
    sendApiRedirect(req, res, '/admin/pageerror', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const imageCropper = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.json({ success: false, message: 'No file uploaded' });
      return;
    }

    res.json({
      success: true,
      url: req.file.path,
    });
  } catch (error) {
    console.error('Crop upload error:', error);
    res
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ success: false, message: 'Upload failed' });
  }
};
