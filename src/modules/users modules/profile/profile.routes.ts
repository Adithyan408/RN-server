import express from 'express';
import nocache from 'nocache';
import { userAuth } from '../../../middlewares/auth.js';
import upload from '../../../middlewares/multer.js';
import {
  changePassword,
  deleteProfileImage,
  forgotEmailValid,
  forgotVerifyOtp,
  getForgotPassword,
  getResetPassword,
  postResetPassword,
  profileUpdate,
  setPassword,
  updateEmail,
  updateVerifyEmail,
  uploadProfileImage,
  verifyPassword,
} from './profile.controller.js';

export const router = express.Router();

router.get('/forgot-password', getForgotPassword);
router.post('/forgot-password', forgotEmailValid);

router.get('/reset-password', nocache(), getResetPassword);
router.post('/reset-password', postResetPassword);
router.post('/forgot-verify-otp', forgotVerifyOtp);

router.post('/account/update-profile', userAuth, profileUpdate);
router.post('/account/set-password', setPassword);
router.post('/account/verifypassword', userAuth, verifyPassword);
router.post('/account/change-password', changePassword);
router.post('/account/email-update', updateEmail);
router.post('/account/verify-email-update', updateVerifyEmail);
router.post('/account/profile-image', upload.single('profileImage'), uploadProfileImage);
router.get('/account/delete-profile-image', userAuth, deleteProfileImage);

export default router;
