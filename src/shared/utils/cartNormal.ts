import type { HydratedDocument } from 'mongoose';
import type { ICart, ICartItem, IInactiveCartItem } from '../../modules/users modules/cart/cart.types.js';
import Category from '../../modules/users modules/categories/category.model.js';
import Product from '../../modules/users modules/products/product.model.js';

/**
 * Filters out deleted, unlisted, or out-of-stock products from a cart document
 * and moves them into `inactiveItems` with a reason using batched lookups.
 */
export const normalizeCart = async (cart: HydratedDocument<ICart>): Promise<void> => {
  const normalizedIds = cart.items.map((item) =>
    typeof item.productId === 'object' && item.productId !== null && '_id' in item.productId
      ? (item.productId as { _id: ICartItem['productId'] })._id
      : item.productId,
  );

  if (normalizedIds.length === 0) {
    if (cart.inactiveItems.length > 0) {
      cart.inactiveItems = [];
      await cart.save();
    }
    return;
  }

  const products = await Product.find({ _id: { $in: normalizedIds } })
    .select('_id category isListed stock')
    .lean()
    .exec();

  const productMap = new Map(products.map((p) => [p._id.toString(), p]));
  const categoryNames = [...new Set(products.map((p) => p.category).filter(Boolean))];
  const categories =
    categoryNames.length > 0
      ? await Category.find({ categoryName: { $in: categoryNames } })
          .select('categoryName isListed')
          .lean()
          .exec()
      : [];
  const categoryMap = new Map(categories.map((c) => [c.categoryName, c.isListed !== false]));

  const activeItems: ICartItem[] = [];
  const inactiveItems: IInactiveCartItem[] = [];

  for (let i = 0; i < cart.items.length; i++) {
    const item = cart.items[i]!;
    const productId = normalizedIds[i]!;
    const product = productMap.get(productId.toString());

    if (!product) {
      inactiveItems.push({ productId, quantity: item.quantity, reason: 'deleted' });
      continue;
    }

    const isCategoryListed = categoryMap.get(product.category) ?? false;

    if (product.isListed === false || !isCategoryListed) {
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
