import express from 'express';
import { adminAuth } from '../../../middlewares/auth.js';
import {
  couponDelete,
  couponUpdate,
  getAddCoupon,
  getCoupon,
  postCouponAdd,
} from './coupon.controller.js';

export const router = express.Router();

router.get('/coupon', adminAuth, getCoupon);
router.get('/coupon/addCoupon', adminAuth, getAddCoupon);
router.post('/coupon/addCoupon', adminAuth, postCouponAdd);
router.post('/coupon/updateCoupon', adminAuth, couponUpdate);
router.get('/coupon/delete', adminAuth, couponDelete);

export default router;
