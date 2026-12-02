import express from 'express';
import { userAuth } from '../../../middlewares/auth.js';
import {
  addAddressNew,
  addresChoose,
  checkoutUpdate,
  loadCheckout,
  postAddress,
} from './checkout.controller.js';

export const router = express.Router();

router.get('/checkout', userAuth, loadCheckout);
router.post('/checkout/select-address', userAuth, addresChoose);
router.post('/checkout/add-address', userAuth, addAddressNew);
router.post('/checkout/save-address', userAuth, postAddress);
router.post('/checkout/update-quantity', userAuth, checkoutUpdate);

export default router;
