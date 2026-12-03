import express from 'express';
import { adminAuth } from '../../../middlewares/auth.js';
import {
  getOrderList,
  loadOrderDetails,
  postOrderUpdate,
  returnApprove,
  returnReject,
  updateSingleItemStatus,
} from './order.controller.js';

export const router = express.Router();

router.get('/orders', adminAuth, getOrderList);
router.post('/orders/:orderId/status', adminAuth, postOrderUpdate);
router.get('/orders/:orderId', adminAuth, loadOrderDetails);
router.post('/orders/:orderId/items/:itemId/approve-return', adminAuth, returnApprove);
router.post('/orders/:orderId/items/:itemId/reject-return', adminAuth, returnReject);
router.post('/orders/:orderId/items/:itemId/status', adminAuth, updateSingleItemStatus);

export default router;
