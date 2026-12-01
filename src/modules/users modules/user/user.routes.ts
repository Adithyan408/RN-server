import express from 'express';
import nocache from 'nocache';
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
  signup,
  verifyOtp,
} from './user.controller.js';

export const router = express.Router();

router.get('/notfound', loadNotFound);
// TODO: wire loadHome once home/product module is implemented
// router.get('/', nocache(), loadHome);
router.get('/signup', nocache(), loadSigup);
router.post('/signup', signup);
router.get('/login', nocache(), loadLogin);
router.post('/login', login);
router.get('/verify-otp', nocache(), loadVerify);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.get('/auth/google', googleAuth);
router.get('/auth/google/callback', googleAuthCallback);
// TODO: add userAuth middleware once auth middleware is implemented
router.get('/account', loadProfile);
router.get('/logout', nocache(), logout);
// TODO: wire deleteProfileImage and getAddress once profile image & address modules are implemented
// router.get('/account/delete-profile-image', deleteProfileImage);
// router.get('/address', getAddress);

export default router;
