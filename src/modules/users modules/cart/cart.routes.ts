import express from 'express';
import { userAuth } from '../../../middlewares/auth.js';
import {
  cartUpdate,
  getCart,
  postCart,
  removeCart,
  validateCart,
} from './cart.controller.js';

export const router = express.Router();

router.get('/cart', userAuth, getCart);
router.post('/addcart', userAuth, postCart);
router.get('/remove-from-cart', userAuth, removeCart);
router.post('/update-cart-quantity', userAuth, cartUpdate);
router.get('/cart/validate', userAuth, validateCart);

export default router;