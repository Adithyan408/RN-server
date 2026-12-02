import express from 'express';
import nocache from 'nocache';
import { userAuth } from '../../../middlewares/auth.js';
import {
  cancelOrder,
  fullOrderCancel,
  invoicedownload,
  listOrders,
  loadOrderDetails,
  returnOrder,
} from './order.controller.js';

export const router = express.Router();

router.get('/orders/:orderId', userAuth, loadOrderDetails);
router.get('/orders/:orderId/invoice', userAuth, invoicedownload);
router.get('/orders', userAuth, listOrders);

router.post('/orders/:orderId/items/:itemId/cancel', userAuth, nocache(), cancelOrder);
router.post('/orders/:orderId/items/:itemId/return', userAuth, returnOrder);
router.post('/orders/:orderId/cancel', userAuth, fullOrderCancel);

export default router;
