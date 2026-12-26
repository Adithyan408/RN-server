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

    const cart = await Cart.findOne({ userId }).select('items.productId').lean().exec();

    if (!cart || !cart.items || cart.items.length === 0) {
      next();
      return;
    }

    const productIds = cart.items.map((item) => item.productId).filter(Boolean);
    if (productIds.length === 0) {
      next();
      return;
    }

    const listedInStockProducts = await Product.find({
      _id: { $in: productIds },
      isListed: { $ne: false },
      stock: { $gt: 0 },
    })
      .select('_id category')
      .lean()
      .exec();

    if (listedInStockProducts.length === 0) {
      next();
      return;
    }

    const categoryNames = [...new Set(listedInStockProducts.map((p) => p.category).filter(Boolean))];
    const categories = await Category.find({
      categoryName: { $in: categoryNames },
    })
      .select('categoryName isListed')
      .lean()
      .exec();

    const categoryListedMap = new Map(
      categories.map((cat) => [cat.categoryName, cat.isListed !== false]),
    );
    const availableProductIdSet = new Set(
      listedInStockProducts
        .filter((p) => categoryListedMap.get(p.category) !== false)
        .map((p) => p._id.toString()),
    );

    let count = 0;
    for (const item of cart.items) {
      if (item.productId && availableProductIdSet.has(item.productId.toString())) {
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
