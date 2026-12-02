import express from 'express';
import nocache from 'nocache';
import { userAuth } from '../../../middlewares/auth.js';
import {
  getProductsDetails,
  getProductStatus,
  liveSearch,
  loadHome,
} from './product.controller.js';

export const router = express.Router();

router.get('/', nocache(), loadHome);
router.get('/product', userAuth, getProductsDetails);
router.get('/status/:productId', userAuth, getProductStatus);
router.get('/live-search', userAuth, liveSearch);

export default router;
