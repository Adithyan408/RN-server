import express from 'express';
import nocache from 'nocache';
import { adminAuth } from '../../../middlewares/auth.js';
import upload from '../../../middlewares/multer.js';
import {
  deleteProduct,
  editProduct,
  getFilteredProducts,
  getProductsAdd,
  geteditProduct,
  imageUpload,
  listProduct,
  productsAdd,
  unlistProduct,
} from './product.controller.js';

export const router = express.Router();

router.get('/products/addProducts', nocache(), adminAuth, getProductsAdd);
router.post(
  '/addProducts',
  nocache(),
  adminAuth,
  upload.array('productImage', 5),
  productsAdd,
);
router.get('/updateProduct', nocache(), adminAuth, geteditProduct);
router.post(
  '/updateProduct',
  adminAuth,
  upload.array('productImages', 5),
  editProduct,
);
router.get('/listProduct', nocache(), adminAuth, listProduct);
router.get('/unlistProduct', nocache(), adminAuth, unlistProduct);
router.get('/deleteProduct', nocache(), adminAuth, deleteProduct);
router.get('/products', nocache(), adminAuth, getFilteredProducts);
router.post(
  '/upload-cropped',
  nocache(),
  adminAuth,
  upload.array('croppedImages', 5),
  imageUpload,
);

export default router;
