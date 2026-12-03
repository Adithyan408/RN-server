import express from 'express';
import nocache from 'nocache';
import { adminAuth } from '../../../middlewares/auth.js';
import {
  addCategory,
  categoryAdd,
  categoryInfo,
  deleteCategory,
  editCategory,
  geteditCategory,
  listCategory,
  unlistCategory,
} from './category.controller.js';

export const router = express.Router();

router.get('/category', nocache(), adminAuth, categoryInfo);
router.get('/category/addCategory', nocache(), adminAuth, categoryAdd);
router.post('/addCategory', nocache(), adminAuth, addCategory);
router.get('/listCategory', nocache(), adminAuth, listCategory);
router.get('/unlistCategory', nocache(), adminAuth, unlistCategory);
router.get('/editCategory', nocache(), adminAuth, geteditCategory);
router.post('/editCategory', adminAuth, editCategory);
router.get('/deleteCategory', nocache(), adminAuth, deleteCategory);

export default router;
