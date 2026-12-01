import '../../../config/env.js';
import bcrypt from 'bcrypt';
import type { NextFunction, Request, Response } from 'express';
import nodemailer from 'nodemailer';
import passport from '../../../config/passport.js';
import { userRepository } from './user.repository.js';
import {
  HttpStatus,
  type LoginBody,
  type OtpVerifyBody,
  type ResendOtpBody,
  type SignupBody,
  type VerifyQuery,
} from './user.types.js';
// @ts-expect-error -- pending coupon model migration
import Coupon from '../../models/couponSchema.js';
// @ts-expect-error -- pending referral reward model migration
import ReferralReward from '../../models/referalSchema.js';

const securePassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, 10);
};

const generateOtp = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const sendVerificationEmail = async (
  name: string,
  email: string,
  otp: string,
): Promise<boolean> => {
  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      port: 587,
      secure: false,
      requireTLS: true,
      auth: {
        user: process.env.NODEMAILER_EMAIL,
        pass: process.env.NODEMAILER_PASSWORD,
      },
    });

    const info = await transporter.sendMail({
      from: process.env.NODEMAILER_EMAIL,
      to: email,
      subject: 'Verify your ReadNest account',
      text: `Hello ${name}, your OTP is ${otp}`,
      html: `<p>Hello <strong>${name}</strong>, your OTP is <b>${otp}</b>.</p>`,
    });

    return info.accepted.length > 0;
  } catch (error) {
    console.error('Error sending verification email:', error);
    return false;
  }
};

export const notfound = async (_req: Request, res: Response): Promise<void> => {
  try {
    res.render('notFound');
  } catch {
    res.redirect('/notfound');
  }
};

export const getSignup = async (req: Request, res: Response): Promise<void> => {
  try {
    const message = req.session.message ?? null;
    req.session.message = null;
    res.render('signup', { message });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).render('notFound');
  }
};

export const getLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.session.user) {
      res.redirect('/');
      return;
    }

    if (req.session.message) {
      const message = req.session.message;
      req.session.message = null;
      res.render('login', { message });
      return;
    }

    res.render('login');
  } catch (error) {
    console.error(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/notfound');
  }
};

export const postLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body as Partial<LoginBody>;
    if (!email || !password) {
      req.session.message = 'Email and password are required';
      res.status(HttpStatus.BAD_REQUEST).redirect('/login');
      return;
    }

    const findUser = await userRepository.findNonAdminByEmail(email);

    if (!findUser) {
      req.session.message = 'User not found';
      res.status(HttpStatus.UNAUTHORIZED).redirect('/login');
      return;
    }
    if (findUser.isBlocked) {
      req.session.message = 'User is Blocked by Admin';
      res.redirect('/login');
      return;
    }
    if (!findUser.password) {
      req.session.message = 'Invalid Credentials';
      res.redirect('/login');
      return;
    }

    const passwordMatch = await bcrypt.compare(password, findUser.password);

    if (!passwordMatch) {
      req.session.message = 'Invalide Credentials';
      res.redirect('/login');
      return;
    }

    req.session.user = { _id: findUser._id };
    res.redirect('/');
  } catch {
    req.session.message = 'Please try again';
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/login');
  }
};

export const postSignup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, confirmPassword, referralCode } =
      req.body as Partial<SignupBody>;

    if (!name || !email || !password || !confirmPassword) {
      req.session.message = 'All fields are required';
      res.status(HttpStatus.BAD_REQUEST).redirect('/signup');
      return;
    }

    if (password !== confirmPassword) {
      req.session.message = 'Passwords do not match';
      res.redirect('/signup');
      return;
    }

    const existingUser = await userRepository.findByEmail(email);
    if (existingUser) {
      req.session.message = 'User with this email already exists';
      res.redirect('/signup');
      return;
    }

    let referredUser = null;

    if (referralCode && referralCode.trim() !== '') {
      const normalizedCode = referralCode.trim().toUpperCase();

      referredUser = await userRepository.findByReferralCode(normalizedCode);

      if (!referredUser) {
        req.session.message = 'Invalid referral code';
        res.redirect('/signup');
        return;
      }

      if (referredUser.email.toLowerCase() === email.toLowerCase()) {
        req.session.message = 'You cannot use your own referral code';
        res.redirect('/signup');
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

    res.redirect(`/verify-otp?email=${encodeURIComponent(email)}`);
    console.log('OTP sent:', otp);
  } catch (error) {
    console.error('Signup error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).redirect('/notfound');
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
    if (!userData) {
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
  res.render('verify-otp', {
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
  const authenticate = passport.authenticate(
    'google',
    (err: unknown, user: Express.User | false | undefined, info?: { message?: string }) => {
      if (err) {
        console.error('Google Auth Error:', err);
        res.redirect('/signup');
        return;
      }
      if (!user) {
        if (info?.message) {
          req.session.message = info.message;
          res.redirect('/login');
          return;
        }
        res.redirect('/signup');
        return;
      }

      req.logIn(user, (loginErr: unknown) => {
        if (loginErr) {
          console.error('Login Error:', loginErr);
          res.redirect('/signup');
          return;
        }
        const userWithMongoId = user as Express.User & { _id?: string };
        req.session.user = { _id: userWithMongoId._id ?? user.id };
        res.redirect('/');
      });
    },
  ) as (req: Request, res: Response, next: NextFunction) => void;

  authenticate(req, res, next);
};

export const profileLoad = async (req: Request, res: Response): Promise<void> => {
  try {
    const message = req.session.message;
    const status = req.session.status;
    const userId = req.session?.user?._id;
    if (!userId) {
      res.redirect('/login');
      return;
    }
    const userData = await userRepository.findByIdLean(userId);
    req.session.message = null;
    req.session.status = null;
    res.render('profile', { user: userData, message, status });
  } catch (error) {
    console.log(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).render('notFound');
  }
};

export const logoutLoad = (req: Request, res: Response): void => {
  req.logout((err: unknown) => {
    if (err) {
      console.error('Logout error:', err);
      res.status(HttpStatus.INTERNAL_SERVER_ERROR).render('notFound');
      return;
    }

    req.session.destroy((destroyErr: unknown) => {
      if (destroyErr) {
        console.error('Session destroy error:', destroyErr);
        res.status(HttpStatus.INTERNAL_SERVER_ERROR).render('notFound');
        return;
      }
      res.clearCookie('user.sid');
      res.redirect('/');
    });
  });
};
