import express from 'express';
import nocache from 'nocache';
import { adminAuth } from '../../../middlewares/auth.js';
import upload from '../../../middlewares/multer.js';
import {
  bannerAdd,
  deleteBanner,
  editBanner,
  getBanner,
  getBannerAdd,
  geteditBanner,
} from './banner.controller.js';

export const router = express.Router();

router.get('/banner', adminAuth, getBanner);
router.get('/banner/addBanner', nocache(), adminAuth, getBannerAdd);
router.post(
  '/banner/addBanner',
  nocache(),
  adminAuth,
  upload.single('bannerImage'),
  bannerAdd,
);
router.get('/banner/updateBanner', nocache(), adminAuth, geteditBanner);
router.post(
  '/banner/updateBanner',
  nocache(),
  adminAuth,
  upload.single('bannerImage'),
  editBanner,
);
router.get('/deleteBanner', nocache(), adminAuth, deleteBanner);

export default router;
