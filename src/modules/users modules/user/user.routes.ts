import express from 'express';
import nocache from 'nocache';
import { userAuth } from '../../../middlewares/auth.js';
import {
  googleAuth,
  googleAuthCallback,
  loadLogin,
  loadNotFound,
  loadProfile,
  loadSigup,
  loadVerify,
  login,
  logout,
  resendOtp,
  sessionStatus,
  signup,
  verifyOtp,
} from './user.controller.js';

export const router = express.Router();

router.get('/notfound', loadNotFound);
router.get('/signup', nocache(), loadSigup);
router.post('/signup', signup);
router.get('/login', nocache(), loadLogin);
router.post('/login', login);
router.get('/verify-otp', nocache(), loadVerify);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.get('/auth/google', googleAuth);
router.get('/auth/google/callback', googleAuthCallback);
router.get('/auth/session', nocache(), sessionStatus);
router.get('/account', userAuth, loadProfile);
router.get('/logout', nocache(), logout);

export default router;
