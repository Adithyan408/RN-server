import express from 'express';
import { userAuth } from '../../../middlewares/auth.js';
import {
  getWishlist,
  moveAllCart,
  moveToCart,
  removeAll,
  removeItem,
  toggleWishlist,
} from './wishlist.controller.js';

export const router = express.Router();

router.get('/wishlist', userAuth, getWishlist);
router.post('/wishlist/toggle', userAuth, toggleWishlist);
router.post('/wishlist/move-to-cart', userAuth, moveToCart);
router.post('/wishlist/move-all-to-cart', userAuth, moveAllCart);
router.post('/wishlist/remove', userAuth, removeItem);
router.post('/wishlist/remove-all', userAuth, removeAll);

export default router;
