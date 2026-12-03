import express from 'express';
import nocache from 'nocache';
import { adminAuth } from '../../../middlewares/auth.js';
import {
  blockCustomers,
  customerInfo,
  unblockCustomers,
} from './customer.controller.js';

export const router = express.Router();

router.get('/users', nocache(), adminAuth, customerInfo);
router.post('/users/block', adminAuth, blockCustomers);
router.post('/users/unblock', adminAuth, unblockCustomers);

export default router;
