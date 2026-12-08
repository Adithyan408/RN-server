import type { Request, Response } from 'express';
import type { QueryFilter } from 'mongoose';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { calculateBestOfferPrice } from '../../../shared/utils/offer.js';
import { getParam } from '../../../shared/utils/request.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import { categoryRepository } from '../categories/category.repository.js';
import { userRepository } from '../user/user.repository.js';
import { wishlistRepository } from '../wishlist/wishlist.repository.js';
import { productRepository } from './product.repository.js';
import type {
  HomeQuery,
  IProduct,
  LiveSearchQuery,
  ProcessedProduct,
  ProductDetailsView,
} from './product.types.js';
import Banner from '../../admin modules/banner/banner.model.js';

export const homeLoad = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const query = req.query as HomeQuery;
    const category = typeof query.category === 'string' && query.category ? query.category : null;

    const min = Array.isArray(query.min) ? query.min.at(-1) : query.min;
    const max = Array.isArray(query.max) ? query.max.at(-1) : query.max;
    const sort = typeof query.sort === 'string' && query.sort ? query.sort : null;

    let selectedLanguages: string[] = [];
    if (query.languages) {
      selectedLanguages = Array.isArray(query.languages)
        ? query.languages
        : query.languages.split(',');
    }

    const filter: QueryFilter<IProduct> = { isListed: true };

    if (category) {
      filter.category = category;
    }
    if (selectedLanguages.length > 0) {
      filter.language = { $in: selectedLanguages };
    }

    const page = Number.parseInt(query.page ?? '', 10) || 1;
    const limit = 20;
    const skip = (page - 1) * limit;

    const products = await productRepository.findListedLean(filter);
    const now = new Date();

    const processedProducts: ProcessedProduct[] = await Promise.all(
      products.map(async (product) => {
        const categoryDoc = await categoryRepository.findByNameLean(product.category);
        const { offerPrice, finalPrice } = calculateBestOfferPrice(
          product.regularPrice,
          product.offer,
          categoryDoc?.offer,
          now,
        );

        return {
          ...product,
          offerPrice,
          effectivePrice: finalPrice,
        };
      }),
    );

    let filteredProducts = processedProducts;

    if (min || max) {
      const minVal = min ? Number.parseInt(min, 10) : null;
      const maxVal = max ? Number.parseInt(max, 10) : null;

      filteredProducts = filteredProducts.filter((product) => {
        if (minVal !== null && product.effectivePrice < minVal) return false;
        if (maxVal !== null && product.effectivePrice > maxVal) return false;
        return true;
      });
    }

    switch (sort) {
      case 'priceAsc':
        filteredProducts.sort((a, b) => a.effectivePrice - b.effectivePrice);
        break;
      case 'priceDesc':
        filteredProducts.sort((a, b) => b.effectivePrice - a.effectivePrice);
        break;
      case 'nameAsc':
        filteredProducts.sort((a, b) => a.productName.localeCompare(b.productName));
        break;
      case 'nameDesc':
        filteredProducts.sort((a, b) => b.productName.localeCompare(a.productName));
        break;
      case 'newest':
        filteredProducts.sort(
          (a, b) =>
            new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime(),
        );
        break;
      case 'oldest':
        filteredProducts.sort(
          (a, b) =>
            new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime(),
        );
        break;
    }

    const totalProducts = filteredProducts.length;
    const totalPages = Math.ceil(totalProducts / limit);
    const paginatedProducts = filteredProducts.slice(skip, skip + limit);

    let wishlistProducts: string[] = [];
    let userData = null;

    if (userId) {
      userData = await userRepository.findById(userId);
      const wishlist = await wishlistRepository.findByUserIdLean(userId);
      wishlistProducts = wishlist ? wishlist.products.map((id) => id.toString()) : [];
    }

    const categories = await categoryRepository.findListed();
    const languages = await productRepository.findDistinctListedLanguages();

    const homeBanner = (await Banner.findOne({ title: 'home-page' })) as
      | { bannerImage?: string }
      | null;

    const queryParams = new URLSearchParams();
    if (category) queryParams.set('category', category);
    if (min) queryParams.set('min', min);
    if (max) queryParams.set('max', max);
    if (sort) queryParams.set('sort', sort);
    selectedLanguages.forEach((lang) => queryParams.append('languages', lang));

    sendApiResponse(res, 'home', {
      user: userData,
      products: paginatedProducts,
      totalPages,
      currentPage: page,
      categories,
      selectedCategory: category,
      selectedLanguages,
      languages,
      min,
      max,
      baseQuery: queryParams.toString(),
      sort,
      homeBanner: homeBanner?.bannerImage || null,
      isHome: req.originalUrl === '/',
      wishlistProducts,
    });
  } catch (error) {
    console.error('Home load error:', error);
    sendApiRedirect(req, res, '/notfound', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const getProductStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const productId = getParam(req.params.productId ?? req.params.id);
    if (!productId) {
      res.status(HttpStatus.BAD_REQUEST).json({ exists: false });
      return;
    }

    const product = await productRepository.findStatusById(productId);
    if (!product) {
      res.status(HttpStatus.NOT_FOUND).json({ exists: false });
      return;
    }

    const category = await categoryRepository.findByName(product.category);

    res.json({
      isProductListed: product.isListed,
      isCategoryListed: category?.isListed ?? false,
      isOutOfStock: product.stock <= 0,
    });
  } catch (err) {
    console.error(err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ message: 'Status check failed' });
  }
};

export const productDetails = async (req: Request, res: Response): Promise<void> => {
  try {
    const productId = typeof req.query.id === 'string' ? req.query.id : undefined;
    const page = req.query.page ?? 1;
    const userId = extractSessionUserId(req.session.user);

    if (!productId) {
      sendApiRedirect(req, res, '/');
      return;
    }

    const queryCopy: Record<string, string> = {};
    for (const [key, value] of Object.entries(req.query)) {
      if (key !== 'id' && typeof value === 'string') {
        queryCopy[key] = value;
      }
    }
    const baseQuery = new URLSearchParams(queryCopy).toString();

    const productDoc = await productRepository.findById(productId);
    if (!productDoc) {
      sendApiRedirect(req, res, '/');
      return;
    }

    const categoryDoc = await categoryRepository.findByName(productDoc.category);

    if (!productDoc.isListed || !categoryDoc?.isListed) {
      sendApiRedirect(req, res, '/');
      return;
    }

    const now = new Date();
    const { bestDiscount, offerPrice } = calculateBestOfferPrice(
      productDoc.regularPrice,
      productDoc.offer,
      categoryDoc.offer,
      now,
    );

    const product: ProductDetailsView = {
      ...productDoc.toObject(),
      offerPrice,
      bestDiscount,
    };

    const similarProductsRaw = await productRepository.findSimilar(product.category, productId, 4);

    const similarProducts: ProductDetailsView[] = await Promise.all(
      similarProductsRaw.map(async (similarDoc) => {
        const obj = similarDoc.toObject();
        const similarCategory = await categoryRepository.findByName(similarDoc.category);
        const { offerPrice: simOfferPrice } = calculateBestOfferPrice(
          similarDoc.regularPrice,
          similarDoc.offer,
          similarCategory?.offer,
          new Date(),
        );

        return {
          ...obj,
          offerPrice: simOfferPrice,
        };
      }),
    );

    let wishlistProducts: string[] = [];
    if (userId) {
      const wishlist = await wishlistRepository.findByUserIdLean(userId);
      wishlistProducts = wishlist ? wishlist.products.map((id) => id.toString()) : [];
    }

    const isProductListed = product.isListed;
    const isCategoryListed = categoryDoc.isListed ?? false;
    const user = userId ? await userRepository.findById(userId) : null;

    sendApiResponse(res, 'productsDetails', {
      user,
      product,
      similarProducts,
      currentPage: page,
      baseQuery,
      wishlistProducts,
      isProductListed,
      isCategoryListed,
    });
  } catch (error) {
    console.log(error);
    sendApiRedirect(req, res, '/notFound', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const searchLive = async (req: Request, res: Response): Promise<void> => {
  try {
    const { q } = req.query as LiveSearchQuery;
    const query = typeof q === 'string' ? q.trim() : '';

    if (!query) {
      res.json([]);
      return;
    }

    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    const products = await productRepository.searchListed(regex, 8);

    res.json(products);
  } catch (error) {
    console.error('Live search error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json([]);
  }
};
