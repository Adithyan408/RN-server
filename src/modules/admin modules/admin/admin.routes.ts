import express from 'express';
import nocache from 'nocache';
import { adminAuth } from '../../../middlewares/auth.js';
import {
  downloadExcel,
  downloadSalesReport,
  loadDashboard,
  loadLogin,
  loadPageError,
  login,
  logout,
} from './admin.controller.js';

export const router = express.Router();

router.get('/login', loadLogin);
router.get('/', nocache(), adminAuth, loadDashboard);
router.get('/logout', nocache(), logout);
router.get('/pageerror', loadPageError);
router.post('/login', login);
router.get('/sales-report', adminAuth, downloadSalesReport);
router.get('/sales-excel', adminAuth, downloadExcel);

export default router;
