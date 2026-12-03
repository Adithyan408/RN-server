import type { HydratedDocument } from 'mongoose';
import type { ICart, ICartItem, IInactiveCartItem } from '../../modules/users modules/cart/cart.types.js';
import Category from '../../modules/users modules/categories/category.model.js';
import Product from '../../modules/users modules/products/product.model.js';

/**
 * Filters out deleted, unlisted, or out-of-stock products from a cart document
 * and moves them into `inactiveItems` with a reason.
 */
export const normalizeCart = async (cart: HydratedDocument<ICart>): Promise<void> => {
  const activeItems: ICartItem[] = [];
  const inactiveItems: IInactiveCartItem[] = [];

  for (const item of cart.items) {
    const productId =
      typeof item.productId === 'object' && item.productId !== null && '_id' in item.productId
        ? (item.productId as { _id: ICartItem['productId'] })._id
        : item.productId;

    const product = await Product.findById(productId);
    if (!product) {
      inactiveItems.push({ productId, quantity: item.quantity, reason: 'deleted' });
      continue;
    }

    const category = await Category.findOne({
      categoryName: product.category,
    });

    if (product.isListed === false || category?.isListed === false) {
      inactiveItems.push({ productId, quantity: item.quantity, reason: 'blocked' });
    } else if (product.stock <= 0) {
      inactiveItems.push({ productId, quantity: item.quantity, reason: 'out-of-stock' });
    } else {
      activeItems.push({ productId, quantity: item.quantity });
    }
  }

  cart.items = activeItems;
  cart.inactiveItems = inactiveItems;

  await cart.save();
};
