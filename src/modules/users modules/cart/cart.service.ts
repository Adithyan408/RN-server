import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { normalizeCart } from '../../../shared/utils/cartNormal.js';
import { calculateBestOfferPrice } from '../../../shared/utils/offer.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import { addressRepository } from '../address/address.repository.js';
import { categoryRepository } from '../categories/category.repository.js';
import { productRepository } from '../products/product.repository.js';
import type { ProductLean } from '../products/product.types.js';
import { cartRepository } from './cart.repository.js';
import type { AddToCartBody, RemoveCartQuery, UpdateCartQtyBody } from './cart.types.js';

export const loadCart = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const cartDoc = await cartRepository.findByUserId(userId);
    if (cartDoc) {
      await normalizeCart(cartDoc);
    }

    const populatedCart = cartDoc
      ? await cartRepository.findByUserIdPopulatedLean(userId)
      : null;

    const validItems = (populatedCart?.items ?? []).filter((item) =>
      Boolean(item.productId),
    );

    const cart = await Promise.all(
      validItems.map(async (item) => {
        const product = item.productId as unknown as ProductLean;
        const now = new Date();
        const regularPrice = product.regularPrice;

        const categoryDoc = await categoryRepository.findByName(product.category);
        const { bestDiscount, offerPrice } = calculateBestOfferPrice(
          regularPrice,
          product.offer,
          categoryDoc?.offer,
          now,
        );

        return {
          _id: product._id,
          name: product.productName,
          price: offerPrice || regularPrice,
          offerPrice,
          regularPrice,
          discount: bestDiscount,
          image: product.productImage?.[0],
          quantity: item.quantity,
          stock: product.stock,
        };
      }),
    );

    const addresses = await addressRepository.findAllByUserId(userId);

    sendApiResponse(res, 'cart', {
      cart,
      addresses,
      inactiveCount: cartDoc?.inactiveItems?.length || 0,
      query: req.query,
    });
  } catch (error) {
    console.log('Cart load error:', error);
    sendApiRedirect(req, res, '/notfound', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const addcart = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const { productId } = req.body as Partial<AddToCartBody>;

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({
        success: false,
        message: 'Please login to continue',
      });
      return;
    }

    if (!productId) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Product ID is required',
      });
      return;
    }

    const product = await productRepository.findById(productId);
    if (!product) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: 'Product not found',
      });
      return;
    }

    const categoryDoc = await categoryRepository.findByName(product.category);

    if (product.isListed === false || categoryDoc?.isListed === false) {
      res.status(HttpStatus.FORBIDDEN).json({
        success: false,
        message: 'Product is no longer available',
      });
      return;
    }

    if (product.stock <= 0) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Product is out of stock',
      });
      return;
    }

    let cart = await cartRepository.findByUserId(userId);

    if (!cart) {
      cart = await cartRepository.createForUser(userId, []);
    }

    const existingItem = cart.items.find(
      (i) => i.productId.toString() === productId.toString(),
    );

    if (existingItem) {
      if (existingItem.quantity >= product.stock) {
        res.status(HttpStatus.BAD_REQUEST).json({
          success: false,
          message: 'Only limited stock available',
        });
        return;
      }

      if (existingItem.quantity >= 10) {
        res.status(HttpStatus.BAD_REQUEST).json({
          success: false,
          message: 'Maximum quantity reached (10)',
        });
        return;
      }

      existingItem.quantity += 1;
    } else {
      if (cart.items.length >= 10) {
        res.status(HttpStatus.BAD_REQUEST).json({
          success: false,
          message: 'Maximum 10 products allowed in cart',
        });
        return;
      }

      cart.items.push({
        productId: new Types.ObjectId(productId),
        quantity: 1,
      });
    }

    await cart.save();
    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Added to cart',
    });
  } catch (error) {
    console.log('Add to DB cart error:', error);
    res.sendStatus(HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const cartRemove = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const { id: productId } = req.query as RemoveCartQuery;

    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    if (productId) {
      await cartRepository.removeItem(userId, productId);
    }

    sendApiRedirect(req, res, '/cart');
  } catch (error) {
    console.log('Error removing cart item:', error);
    sendApiRedirect(req, res, '/cart', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const updateCartQuantity = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const { productId, quantity } = req.body as Partial<UpdateCartQtyBody>;

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'Login required' });
      return;
    }

    if (!productId || !quantity) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Invalid input' });
      return;
    }

    const product = await productRepository.findById(productId);
    if (!product) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'Product not found' });
      return;
    }

    const categoryDoc = await categoryRepository.findByName(product.category);

    if (
      product.isListed === false ||
      categoryDoc?.isListed === false ||
      product.stock <= 0
    ) {
      res.status(HttpStatus.FORBIDDEN).json({
        success: false,
        message: 'Product is no longer available',
      });
      return;
    }

    if (quantity < 1 || quantity > 10 || quantity > product.stock) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message:
          quantity > product.stock
            ? `Only ${product.stock} items available in stock`
            : 'Quantity must be between 1 and 10',
      });
      return;
    }

    await cartRepository.updateItemQuantity(userId, productId, quantity);

    res.json({ success: true });
  } catch (error) {
    console.log('Quantity update error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const validateCartBeforeCheckout = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ message: 'Login required' });
      return;
    }

    const cart = await cartRepository.findByUserIdLean(userId);
    if (!cart || cart.items.length === 0) {
      res.status(HttpStatus.BAD_REQUEST).json({ message: 'Cart is empty' });
      return;
    }

    const unavailableItems: Array<{ name: string; reason: string }> = [];
    const validItems = [];

    for (const item of cart.items) {
      const product = await productRepository.findByIdLean(item.productId);
      if (!product) {
        unavailableItems.push({
          name: 'Unknown product',
          reason: 'Product no longer exists',
        });
        continue;
      }

      const category = await categoryRepository.findByNameLean(product.category);

      if (
        product.isListed === false ||
        category?.isListed === false ||
        product.stock <= 0
      ) {
        unavailableItems.push({
          name: product.productName,
          reason: product.stock <= 0 ? 'Out of stock' : 'No longer available',
        });
      } else {
        validItems.push(item);
      }
    }

    if (unavailableItems.length > 0) {
      await cartRepository.setItems(userId, validItems);
    }

    res.json({
      success: true,
      unavailableItems,
      removedCount: unavailableItems.length,
    });
  } catch (err) {
    console.error('Cart validation error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ message: 'Server error' });
  }
};
