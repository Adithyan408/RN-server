import '../../../config/env.js';
import bcrypt from 'bcrypt';
import type { NextFunction, Request, Response } from 'express';
import passport from '../../../config/passport.js';
import { getClearCookieOptions } from '../../../config/session.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import {
  sanitizeUserObject,
  sendApiRedirect,
  sendApiResponse,
} from '../../../shared/utils/apiResponse.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import {
  generateOtp,
  securePassword,
  sendVerificationEmail,
} from '../../../shared/utils/verify.js';
import { userRepository } from './user.repository.js';
import type {
  LoginBody,
  OtpVerifyBody,
  ResendOtpBody,
  SignupBody,
  VerifyQuery,
} from './user.types.js';
import Coupon from '../../admin modules/coupon/coupon.model.js';
import ReferralReward from './referralReward.model.js';

export const notfound = async (_req: Request, res: Response): Promise<void> => {
  sendApiResponse(res, 'notFound', undefined, HttpStatus.NOT_FOUND);
};

export const getSignup = async (req: Request, res: Response): Promise<void> => {
  try {
    const message = req.session.message ?? null;
    req.session.message = null;
    sendApiResponse(res, 'signup', { message });
  } catch {
    sendApiResponse(res, 'notFound', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const getLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.session.user) {
      sendApiRedirect(req, res, '/');
      return;
    }

    if (req.session.message) {
      const message = req.session.message;
      req.session.message = null;
      sendApiResponse(res, 'login', { message });
      return;
    }

    sendApiResponse(res, 'login');
  } catch (error) {
    console.error(error);
    sendApiRedirect(req, res, '/notfound', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const postLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body as Partial<LoginBody>;
    if (!email || !password) {
      req.session.message = 'Email and password are required';
      sendApiRedirect(req, res, '/login', HttpStatus.BAD_REQUEST);
      return;
    }

    const findUser = await userRepository.findNonAdminByEmail(email);

    if (!findUser) {
      req.session.message = 'User not found';
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }
    if (findUser.isBlocked) {
      req.session.message = 'User is Blocked by Admin';
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }
    if (!findUser.password) {
      req.session.message = 'Invalid Credentials';
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const passwordMatch = await bcrypt.compare(password, findUser.password);

    if (!passwordMatch) {
      req.session.message = 'Invalide Credentials';
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    req.session.user = { _id: findUser._id };
    sendApiRedirect(req, res, '/');
  } catch {
    req.session.message = 'Please try again';
    sendApiRedirect(req, res, '/login', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const postSignup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, confirmPassword, referralCode } =
      req.body as Partial<SignupBody>;

    if (!name || !email || !password || !confirmPassword) {
      req.session.message = 'All fields are required';
      sendApiRedirect(req, res, '/signup', HttpStatus.BAD_REQUEST);
      return;
    }

    if (password !== confirmPassword) {
      req.session.message = 'Passwords do not match';
      sendApiRedirect(req, res, '/signup', HttpStatus.BAD_REQUEST);
      return;
    }

    const existingUser = await userRepository.findByEmail(email);
    if (existingUser) {
      req.session.message = 'User with this email already exists';
      sendApiRedirect(req, res, '/signup', HttpStatus.BAD_REQUEST);
      return;
    }

    let referredUser = null;

    if (referralCode && referralCode.trim() !== '') {
      const normalizedCode = referralCode.trim().toUpperCase();

      referredUser = await userRepository.findByReferralCode(normalizedCode);

      if (!referredUser) {
        req.session.message = 'Invalid referral code';
        sendApiRedirect(req, res, '/signup', HttpStatus.BAD_REQUEST);
        return;
      }

      if (referredUser.email.toLowerCase() === email.toLowerCase()) {
        req.session.message = 'You cannot use your own referral code';
        sendApiRedirect(req, res, '/signup', HttpStatus.BAD_REQUEST);
        return;
      }
    }

    const otp = generateOtp();
    const emailSent = await sendVerificationEmail(name, email, otp);

    if (!emailSent) {
      res.json('Email-error');
      return;
    }

    req.session.userOtp = otp;

    req.session.userData = {
      name,
      email,
      password,
      referredBy: referredUser ? referredUser.referralCode : null,
    };

    sendApiRedirect(req, res, `/verify-otp?email=${encodeURIComponent(email)}`);
    console.log('OTP sent:', otp);
  } catch (error) {
    console.error('Signup error:', error);
    sendApiRedirect(req, res, '/notfound', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const otpVerify = async (req: Request, res: Response): Promise<void> => {
  try {
    const { otp } = req.body as Partial<OtpVerifyBody>;

    if (!otp || otp !== req.session.userOtp) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Invalid OTP. Please try again.',
      });
      return;
    }

    const userData = req.session.userData;
    if (!userData || !userData.name || !userData.password) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Session expired. Please sign up again.',
      });
      return;
    }

    const passwordHash = await securePassword(userData.password);

    const newUser = await userRepository.create({
      name: userData.name,
      email: userData.email,
      password: passwordHash,
      referredBy: userData.referredBy ?? null,
    });

    if (newUser.referredBy) {
      const inviter = await userRepository.findByReferralCode(newUser.referredBy);

      if (inviter && inviter._id.toString() !== newUser._id.toString()) {
        let referralCoupon = await Coupon.findOne({
          code: 'SPECIAL10',
          userId: inviter._id,
          type: 'referral',
        });

        if (!referralCoupon) {
          referralCoupon = await Coupon.create({
            code: 'SPECIAL10',
            discount: 10,
            start: new Date(),
            expiry: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            minPurchase: 0,
            maxDiscount: null,
            userId: inviter._id,
            type: 'referral',
            maxUse: 1,
          });
        }

        const alreadyRewarded = await ReferralReward.findOne({
          referrerId: inviter._id,
          referredUserId: newUser._id,
          couponCode: 'SPECIAL10',
        });

        if (!alreadyRewarded) {
          await ReferralReward.create({
            referrerId: inviter._id,
            referredUserId: newUser._id,
            couponCode: 'SPECIAL10',
            discount: 10,
          });
        }
      }
    }

    req.session.user = { _id: newUser._id };
    req.session.userOtp = null;
    req.session.userData = null;

    res.json({
      success: true,
      message: 'OTP verified successfully',
      redirect: '/',
    });
  } catch (error) {
    console.error('OTP Verify Error:', error);
    res
      .status(HttpStatus.BAD_REQUEST)
      .json({ success: false, message: 'Internal server error' });
  }
};

export const verifyLoad = async (req: Request, res: Response): Promise<void> => {
  const { forgot, email } = req.query as VerifyQuery;
  sendApiResponse(res, 'verify-otp', {
    email,
    fromForgotPassword: forgot === 'true',
  });
};

export const otpResend = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = req.body as ResendOtpBody;
    const name = req.session.userData?.name ?? body.name;
    const email = req.session.userData?.email ?? body.email;

    if (!name || !email) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Name and email are required to resend OTP',
      });
      return;
    }

    const otp = generateOtp();
    console.log('Resent OTP:', otp);

    req.session.userOtp = otp;

    sendVerificationEmail(name, email, otp)
      .then(() => console.log('OTP email sent'))
      .catch((err: unknown) => console.error('OTP email error:', err));

    res.sendStatus(HttpStatus.OK);
  } catch (error) {
    console.log(error);
    res.sendStatus(HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const authGoogle = (req: Request, res: Response, next: NextFunction): void => {
  const clientUrl = (process.env.CLIENT_URL ?? 'http://localhost:5173').replace(/\/$/, '');
  const authenticate = passport.authenticate(
    'google',
    (err: unknown, user: Express.User | false | undefined, info?: { message?: string }) => {
      if (err) {
        console.error('Google Auth Error:', err);
        res.redirect(`${clientUrl}/signup`);
        return;
      }
      if (!user) {
        if (info?.message) {
          req.session.message = info.message;
          res.redirect(`${clientUrl}/login?error=${encodeURIComponent(info.message)}`);
          return;
        }
        res.redirect(`${clientUrl}/signup`);
        return;
      }

      req.logIn(user, (loginErr: unknown) => {
        if (loginErr) {
          console.error('Login Error:', loginErr);
          res.redirect(`${clientUrl}/signup`);
          return;
        }
        const userWithMongoId = user as Express.User & { _id?: string };
        req.session.user = { _id: userWithMongoId._id ?? user.id };
        req.session.save((saveErr: unknown) => {
          if (saveErr) {
            console.error('Session save error after OAuth:', saveErr);
          }
          res.redirect(`${clientUrl}/`);
        });
      });
    },
  ) as (req: Request, res: Response, next: NextFunction) => void;

  authenticate(req, res, next);
};

export const getSessionStatus = (req: Request, res: Response): void => {
  res.set('Cache-Control', 'private, no-store');
  res.status(HttpStatus.OK).json({
    success: true,
    user: sanitizeUserObject(res.locals.user ?? null),
    cartCount: res.locals.cartCount ?? 0,
    authenticated: Boolean(extractSessionUserId(req.session?.user) && res.locals.user),
  });
};

export const profileLoad = async (req: Request, res: Response): Promise<void> => {
  try {
    const message = req.session.message;
    const status = req.session.status;
    const userId = extractSessionUserId(req.session?.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }
    const userData = res.locals.user ?? (await userRepository.findByIdLean(userId));
    req.session.message = null;
    req.session.status = null;
    sendApiResponse(res, 'profile', { user: userData, message, status });
  } catch (error) {
    console.log(error);
    sendApiResponse(res, 'notFound', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const logoutLoad = (req: Request, res: Response): void => {
  req.logout((err: unknown) => {
    if (err) {
      console.error('Logout error:', err);
      sendApiResponse(res, 'notFound', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
      return;
    }

    req.session.destroy((destroyErr: unknown) => {
      if (destroyErr) {
        console.error('Session destroy error:', destroyErr);
        sendApiResponse(res, 'notFound', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
        return;
      }
      res.clearCookie('user.sid', getClearCookieOptions());
      sendApiRedirect(req, res, '/');
    });
  });
};
