import type { Request, Response } from 'express';
import {
  WishlistToggle,
  loadWishlist,
  moveAllToCart,
  moveSingleToCart,
  removeAllWishlistItems,
  removeSingleWishlistItem,
} from './wishlist.service.js';

export const toggleWishlist = async (req: Request, res: Response): Promise<void> => {
  await WishlistToggle(req, res);
};

export const getWishlist = async (req: Request, res: Response): Promise<void> => {
  await loadWishlist(req, res);
};

export const moveToCart = async (req: Request, res: Response): Promise<void> => {
  await moveSingleToCart(req, res);
};

export const moveAllCart = async (req: Request, res: Response): Promise<void> => {
  await moveAllToCart(req, res);
};

export const removeItem = async (req: Request, res: Response): Promise<void> => {
  await removeSingleWishlistItem(req, res);
};

export const removeAll = async (req: Request, res: Response): Promise<void> => {
  await removeAllWishlistItems(req, res);
};
