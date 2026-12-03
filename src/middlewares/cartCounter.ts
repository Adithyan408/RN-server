import type { NextFunction, Request, Response } from 'express';
import Category from '../modules/users modules/categories/category.model.js';
import Cart from '../modules/users modules/cart/cart.model.js';
import Product from '../modules/users modules/products/product.model.js';
import { extractSessionUserId } from '../shared/utils/session.js';

const cartCountMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  res.locals.cartCount = 0;

  try {
    const userId = extractSessionUserId(req.session?.user);
    if (!userId) {
      next();
      return;
    }

    const cart = await Cart.findOne({ userId }).lean().exec();

    if (!cart || !cart.items || cart.items.length === 0) {
      next();
      return;
    }

    let count = 0;

    for (const item of cart.items) {
      const product = await Product.findById(item.productId).lean().exec();
      if (!product) continue;

      const category = await Category.findOne({
        categoryName: product.category,
      })
        .lean()
        .exec();

      const isAvailable =
        product.isListed !== false &&
        category?.isListed !== false &&
        product.stock > 0;

      if (isAvailable) {
        count += 1;
      }
    }

    res.locals.cartCount = count;
  } catch (error) {
    console.error('Cart count middleware error:', error);
  }

  next();
};

export default cartCountMiddleware;
