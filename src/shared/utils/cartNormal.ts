import type { HydratedDocument, Types } from 'mongoose';
import type { ICart, ICartItem, IInactiveCartItem } from '../../modules/users modules/cart/cart.types.js';

interface PopulatedCartProduct {
  _id: Types.ObjectId;
  isListed?: boolean;
  stock?: number;
}

/**
 * Filters out missing/unlisted/out-of-stock products from a populated cart document
 * and moves them to `inactiveItems`, persisting changes when needed.
 */
export const normalizeCart = async (cartDoc: HydratedDocument<ICart>): Promise<void> => {
  const validItems: ICartItem[] = [];
  const inactiveItems: IInactiveCartItem[] = [...(cartDoc.inactiveItems ?? [])];
  let modified = false;

  for (const item of cartDoc.items) {
    const product = item.productId as unknown as PopulatedCartProduct | null;

    if (!product || product.isListed === false || (product.stock ?? 0) <= 0) {
      modified = true;
      if (product?._id) {
        inactiveItems.push({
          productId: product._id,
          quantity: item.quantity,
          reason: !product ? 'Unavailable' : (product.stock ?? 0) <= 0 ? 'Out of stock' : 'Unlisted',
        });
      }
      continue;
    }

    if (item.quantity > (product.stock ?? 0)) {
      modified = true;
      item.quantity = product.stock ?? 1;
    }

    validItems.push(item);
  }

  if (modified) {
    cartDoc.items = validItems;
    cartDoc.inactiveItems = inactiveItems;
    await cartDoc.save();
  }
};
