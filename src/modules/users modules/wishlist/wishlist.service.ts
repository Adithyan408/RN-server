import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { calculateBestOfferPrice } from '../../../shared/utils/offer.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import { cartRepository } from '../cart/cart.repository.js';
import { categoryRepository } from '../categories/category.repository.js';
import { productRepository } from '../products/product.repository.js';
import { userRepository } from '../user/user.repository.js';
import { wishlistRepository } from './wishlist.repository.js';
import type { WishlistProductBody } from './wishlist.types.js';

export const WishlistToggle = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const { productId } = req.body as Partial<WishlistProductBody>;

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'Unauthorized' });
      return;
    }

    if (!productId) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'Product ID missing' });
      return;
    }

    let wishlist = await wishlistRepository.findByUserId(userId);

    if (!wishlist) {
      wishlist = await wishlistRepository.createForUser(userId, [productId]);
      res.status(HttpStatus.OK).json({ success: true, inWishlist: true });
      return;
    }

    const index = wishlist.products.findIndex((p) => p.toString() === productId);

    if (index > -1) {
      wishlist.products.splice(index, 1);
      await wishlist.save();
      res.json({ success: true, inWishlist: false });
      return;
    }

    wishlist.products.push(new Types.ObjectId(productId));
    await wishlist.save();
    res.status(HttpStatus.OK).json({ success: true, inWishlist: true });
  } catch (err) {
    console.error('Wishlist toggle error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Server error' });
  }
};

export const loadWishlist = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const wishlist = await wishlistRepository.findByUserIdLean(userId);

    if (!wishlist || wishlist.products.length === 0) {
      sendApiResponse(res, 'wishlist', {
        wishlist: [],
        user: req.session.user,
      });
      return;
    }

    const products = await productRepository.findByIdsLean(wishlist.products);

    const finalWishlist = await Promise.all(
      products.map(async (product) => {
        const categoryDoc = await categoryRepository.findByName(product.category);
        const isAvailable =
          product.isListed !== false &&
          categoryDoc?.isListed !== false &&
          product.stock > 0;

        const regularPrice = product.regularPrice;
        const { bestDiscount, offerPrice } = calculateBestOfferPrice(
          regularPrice,
          product.offer,
          categoryDoc?.offer,
          new Date(),
        );

        return {
          _id: product._id,
          productName: product.productName,
          productImage: product.productImage,
          regularPrice,
          offerPrice,
          discount: bestDiscount,
          price: offerPrice || regularPrice,
          stock: product.stock,
          isAvailable,
        };
      }),
    );

    const user = await userRepository.findById(userId);
    sendApiResponse(res, 'wishlist', {
      wishlist: finalWishlist,
      user,
    });
  } catch (error) {
    console.error('Error loading wishlist:', error);
    sendApiResponse(res, 'notFound', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const moveSingleToCart = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const { productId } = req.body as Partial<WishlistProductBody>;

    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }
    if (!productId) {
      sendApiRedirect(req, res, '/wishlist?error=not-found', HttpStatus.NOT_FOUND);
      return;
    }

    const product = await productRepository.findById(productId);
    if (!product) {
      sendApiRedirect(req, res, '/wishlist?error=not-found', HttpStatus.NOT_FOUND);
      return;
    }

    const categoryDoc = await categoryRepository.findByName(product.category);

    if (
      product.isListed === false ||
      categoryDoc?.isListed === false ||
      product.stock <= 0
    ) {
      sendApiRedirect(req, res, '/wishlist?error=product-unavailable');
      return;
    }

    let cart = await cartRepository.findByUserId(userId);
    if (!cart) {
      cart = await cartRepository.createForUser(userId, []);
    }

    const itemExists = cart.items.find(
      (i) => i.productId.toString() === productId.toString(),
    );

    if (itemExists) {
      itemExists.quantity += 1;
    } else {
      cart.items.push({ productId: new Types.ObjectId(productId), quantity: 1 });
    }

    await cart.save();

    const freshProduct = await productRepository.findById(productId);
    const freshCategory = freshProduct
      ? await categoryRepository.findByName(freshProduct.category)
      : null;

    if (
      !freshProduct ||
      freshProduct.isListed === false ||
      freshCategory?.isListed === false ||
      freshProduct.stock <= 0
    ) {
      await cartRepository.removeItem(userId, productId);
      sendApiRedirect(req, res, '/wishlist?error=product-unavailable');
      return;
    }

    await wishlistRepository.removeProduct(userId, productId);
    sendApiRedirect(req, res, '/cart');
  } catch (error) {
    console.log('Move single wishlist item error:', error);
    sendApiRedirect(req, res, '/wishlist?error=server', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const moveAllToCart = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const wishlist = await wishlistRepository.findByUserIdLean(userId);
    if (!wishlist || wishlist.products.length === 0) {
      sendApiRedirect(req, res, '/wishlist');
      return;
    }

    for (const productId of wishlist.products) {
      const product = await productRepository.findById(productId);
      if (!product) {
        sendApiRedirect(req, res, '/wishlist?error=product-unavailable');
        return;
      }

      const categoryDoc = await categoryRepository.findByName(product.category);

      if (
        product.isListed === false ||
        categoryDoc?.isListed === false ||
        product.stock <= 0
      ) {
        sendApiRedirect(req, res, '/wishlist?error=product-unavailable');
        return;
      }
    }

    let cart = await cartRepository.findByUserId(userId);
    if (!cart) {
      cart = await cartRepository.createForUser(userId, []);
    }

    for (const productId of wishlist.products) {
      const itemExists = cart.items.find(
        (i) => i.productId.toString() === productId.toString(),
      );

      if (itemExists) {
        itemExists.quantity += 1;
      } else {
        cart.items.push({ productId, quantity: 1 });
      }
    }

    await cart.save();

    for (const productId of wishlist.products) {
      const product = await productRepository.findById(productId);
      const categoryDoc = product
        ? await categoryRepository.findByName(product.category)
        : null;

      if (
        !product ||
        product.isListed === false ||
        categoryDoc?.isListed === false ||
        product.stock <= 0
      ) {
        await cartRepository.removeItems(userId, wishlist.products);
        sendApiRedirect(req, res, '/wishlist?error=product-unavailable');
        return;
      }
    }

    await wishlistRepository.clearProducts(userId);
    sendApiRedirect(req, res, '/cart');
  } catch (error) {
    console.log('Move all wishlist items error:', error);
    sendApiRedirect(req, res, '/wishlist?error=server', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const removeSingleWishlistItem = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const { productId } = req.body as Partial<WishlistProductBody>;

    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    if (productId) {
      await wishlistRepository.removeProduct(userId, productId);
    }

    sendApiRedirect(req, res, '/wishlist');
  } catch (error) {
    console.log('Error removing wishlist item:', error);
    sendApiRedirect(req, res, '/wishlist', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const removeAllWishlistItems = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);

    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    await wishlistRepository.clearProducts(userId);
    sendApiRedirect(req, res, '/wishlist');
  } catch (error) {
    console.log('Error clearing wishlist:', error);
    sendApiRedirect(req, res, '/wishlist', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};
