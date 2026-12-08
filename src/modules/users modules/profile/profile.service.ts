import bcrypt from 'bcrypt';
import type { Request, Response } from 'express';
import cloudinary from '../../../config/cloudinary.js';
import { ERROR_MESSAGES } from '../../../shared/constants/errorMessages.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { CLOUDINARY_UPLOAD_FOLDER } from '../../../shared/constants/upload.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import {
  generateOtp,
  securePassword,
  sendVerificationEmail,
} from '../../../shared/utils/verify.js';
import { profileRepository } from './profile.repository.js';
import type {
  ChangePasswordBody,
  EmailUpdateBody,
  ForgotEmailBody,
  ForgotPasswordQuery,
  ForgotVerifyBody,
  ResetPasswordBody,
  ResetPasswordQuery,
  SetPasswordBody,
  UpdateProfileBody,
  VerifyEmailUpdateBody,
  VerifyPasswordBody,
} from './profile.types.js';

const extractCloudinaryPublicId = (imageUrl: string): string | undefined => {
  const filename = imageUrl.split('/').pop();
  return filename?.split('.')[0];
};

export const forgotPassword = async (_req: Request, res: Response): Promise<void> => {
  try {
    const { error } = _req.query as ForgotPasswordQuery;
    sendApiResponse(res, 'forgot-password', { error });
  } catch {
    sendApiResponse(res, 'notFound', {}, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const forgotEmail = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body as Partial<ForgotEmailBody>;
    if (!email) {
      sendApiRedirect(req, res, '/forgot-password?error=Email is required', HttpStatus.BAD_REQUEST);
      return;
    }

    const findUser = await profileRepository.findUserByEmail(email);
    if (!findUser) {
      sendApiRedirect(req, res, '/forgot-password?error=User does not exist', HttpStatus.UNAUTHORIZED);
      return;
    }

    const otp = generateOtp();
    const emailSent = await sendVerificationEmail(findUser.name, email, otp);

    if (!emailSent) {
      sendApiResponse(
        res,
        'forgot-password',
        { message: "Can't send Email , Try after some time" },
        HttpStatus.BAD_REQUEST,
      );
      return;
    }

    req.session.userOtp = {
      code: otp,
      expiresAt: Date.now() + 5 * 60 * 1000,
    };
    req.session.userData = { email };

    sendApiRedirect(req, res, `/verify-otp?forgot=true&email=${encodeURIComponent(email)}`);
    console.log('otp sent', otp);
  } catch {
    sendApiRedirect(req, res, '/notfound', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const forgotVerify = async (req: Request, res: Response): Promise<void> => {
  try {
    const { otp } = req.body as Partial<ForgotVerifyBody>;
    const storedOtp = req.session.userOtp;

    if (
      !storedOtp ||
      typeof storedOtp !== 'object' ||
      Date.now() > storedOtp.expiresAt
    ) {
      req.session.userOtp = null;
      sendApiResponse(
        res,
        'verify-otp',
        { message: 'OTP expired. Please request a new one.' },
        HttpStatus.BAD_REQUEST,
      );
      return;
    }

    if (otp === storedOtp.code) {
      const email = req.session.userData?.email;
      req.session.userOtp = null;

      if (!email) {
        sendApiResponse(
          res,
          'verify-otp',
          { message: 'Session expired. Please try again.' },
          HttpStatus.BAD_REQUEST,
        );
        return;
      }

      res.json({
        success: true,
        message: 'OTP verified successfully!',
        redirect: `/reset-password?email=${encodeURIComponent(email)}`,
      });
      return;
    }

    sendApiResponse(
      res,
      'verify-otp',
      { message: 'Invalid OTP. Please try again.' },
      HttpStatus.BAD_REQUEST,
    );
  } catch {
    sendApiResponse(
      res,
      'verify-otp',
      { message: 'Something went wrong.' },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.query as ResetPasswordQuery;
    if (!email) {
      sendApiRedirect(req, res, '/forgot-password');
      return;
    }
    sendApiResponse(res, 'reset-password', { email });
  } catch {
    sendApiResponse(res, 'notFound', {}, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const resetPasswordPost = async (req: Request, res: Response): Promise<void> => {
  try {
    const { newPassword, confirmPassword } = req.body as Partial<ResetPasswordBody>;
    const email = req.session.userData?.email;

    if (!newPassword || !confirmPassword || !email) {
      sendApiResponse(
        res,
        'reset-password',
        { message: 'Session expired or missing password fields.', email },
        HttpStatus.BAD_REQUEST,
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      sendApiResponse(
        res,
        'reset-password',
        { message: 'Passwords do not match.', email },
        HttpStatus.BAD_REQUEST,
      );
      return;
    }

    if (newPassword.length < 6) {
      sendApiResponse(
        res,
        'reset-password',
        { message: 'Password must be at least 6 characters long.' },
        HttpStatus.BAD_REQUEST,
      );
      return;
    }

    const hashedPassword = await securePassword(newPassword);
    const modifiedCount = await profileRepository.updatePasswordByEmail(email, hashedPassword);

    if (modifiedCount === 0) {
      sendApiResponse(res, 'reset-password', { message: 'User not found.' }, HttpStatus.NOT_FOUND);
      return;
    }

    req.session.userEmail = null;
    req.session.userOtp = null;
    req.session.userData = null;

    sendApiRedirect(req, res, '/login');
  } catch {
    sendApiResponse(
      res,
      'reset-password',
      { message: 'Something went wrong.' },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
};

export const updateProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const { firstName, lastName, phone } = req.body as Partial<UpdateProfileBody>;
    const userId = extractSessionUserId(req.session.user);

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'Unauthorized' });
      return;
    }

    if (!firstName || !firstName.trim()) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'First name is required',
      });
      return;
    }

    if (phone && !/^[0-9]{10}$/.test(phone)) {
      res.json({
        success: false,
        message: 'Invalid phone number',
      });
      return;
    }

    const updateData: { name: string; phone?: string } = {
      name: lastName?.trim()
        ? `${firstName.trim()} ${lastName.trim()}`
        : firstName.trim(),
      ...(phone ? { phone } : {}),
    };

    await profileRepository.updateProfileFields(userId, updateData);

    res.json({ success: true });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Server error',
    });
  }
};

export const emailUpdate = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body as Partial<EmailUpdateBody>;
    if (!email) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Email is required' });
      return;
    }

    const existingUser = await profileRepository.findUserByEmail(email);
    if (existingUser) {
      res.json({ success: false, message: 'Email already in use' });
      return;
    }

    const otp = generateOtp();
    const sessionUser =
      typeof req.session.user === 'object' && req.session.user !== null
        ? req.session.user
        : null;
    const name = sessionUser?.name ?? 'User';

    const emailSent = await sendVerificationEmail(name, email, otp);
    if (!emailSent) {
      res.json({
        success: false,
        message: 'Cannot send email right now',
      });
      return;
    }

    console.log('OTP sent:', otp);

    req.session.emailOtp = otp;
    req.session.newEmail = email;

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Server error' });
  }
};

export const verifyEmailUpdate = async (req: Request, res: Response): Promise<void> => {
  try {
    const { otp } = req.body as Partial<VerifyEmailUpdateBody>;
    const userId = extractSessionUserId(req.session.user);

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'Unauthorized' });
      return;
    }

    if (!otp || otp !== req.session.emailOtp) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Incorrect OTP' });
      return;
    }

    const newEmail = req.session.newEmail;
    if (!newEmail) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'No pending email' });
      return;
    }

    await profileRepository.updateEmail(userId, newEmail);

    req.session.emailOtp = null;
    req.session.newEmail = null;

    res.json({ success: true, message: 'Email updated successfully' });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Server error' });
  }
};

export const passwordSet = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body as Partial<SetPasswordBody>;
    if (!email) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Email is required' });
      return;
    }

    const findUser = await profileRepository.findUserByEmail(email);
    if (!findUser) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'Invalid Email ID' });
      return;
    }

    const otp = generateOtp();
    const emailSent = await sendVerificationEmail(findUser.name, email, otp);

    if (!emailSent) {
      res.json({ success: false, message: "Can't sent Email Now" });
      return;
    }

    console.log('otp send :', otp);
    req.session.userOtp = otp;
    req.session.userData = {
      name: findUser.name,
      email,
      ...(findUser.password ? { password: findUser.password } : {}),
    };
    res.json({ success: true });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Server Error' });
  }
};

export const passwordVerify = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, otp, password, confirmPassword } = req.body as Partial<VerifyPasswordBody>;

    if (!email || !otp || !password || !confirmPassword) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'All fields are required' });
      return;
    }

    if (otp !== req.session.userOtp) {
      res.json({ success: false, message: 'Incorrect OTP' });
      return;
    }

    if (password !== confirmPassword) {
      res.json({ success: false, message: 'Passwords do not match' });
      return;
    }

    const user = await profileRepository.findUserByEmail(email);
    if (!user) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'User not found' });
      return;
    }

    user.password = await securePassword(password);
    await user.save();

    req.session.userOtp = null;

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Password updated successfully',
    });
  } catch (error) {
    console.log(error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Server error' });
  }
};

export const passwordChange = async (req: Request, res: Response): Promise<void> => {
  const { currentPassword, newPassword } = req.body as Partial<ChangePasswordBody>;
  const userId = extractSessionUserId(req.session.user);

  if (!userId || !currentPassword || !newPassword) {
    res.status(HttpStatus.BAD_REQUEST).json({
      success: false,
      message: 'Missing required fields',
    });
    return;
  }

  try {
    const user = await profileRepository.findUserById(userId);

    if (!user || !user.password) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'No password set for this account',
      });
      return;
    }

    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Incorrect current password',
      });
      return;
    }

    const hashed = await securePassword(newPassword);
    await profileRepository.updatePasswordById(user._id, hashed);

    res.json({ success: true });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: ERROR_MESSAGES.SERVER.INTERNAL_ERROR,
    });
  }
};

export const profileImage = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);

    if (!userId) {
      req.session.status = 'error';
      req.session.message = ERROR_MESSAGES.AUTH.SESSION_EXPIRED;
      sendApiRedirect(req, res, '/account', HttpStatus.UNAUTHORIZED);
      return;
    }

    const user = await profileRepository.findUserById(userId);
    if (!user) {
      req.session.status = 'error';
      req.session.message = ERROR_MESSAGES.AUTH.SESSION_EXPIRED;
      sendApiRedirect(req, res, '/account', HttpStatus.UNAUTHORIZED);
      return;
    }

    if (!req.file) {
      req.session.status = 'error';
      req.session.message = 'Please upload a valid image.';
      sendApiRedirect(req, res, '/account', HttpStatus.BAD_REQUEST);
      return;
    }

    if (user.profileImage) {
      try {
        const publicId = extractCloudinaryPublicId(user.profileImage);
        if (publicId) {
          await cloudinary.uploader.destroy(`${CLOUDINARY_UPLOAD_FOLDER}/${publicId}`);
        }
      } catch (err) {
        console.error('Cloudinary delete failed:', err);
      }
    }

    const newImageUrl = req.file.path;
    user.profileImage = newImageUrl;
    await user.save();

    if (typeof req.session.user === 'object' && req.session.user !== null) {
      req.session.user.profileImage = newImageUrl;
    }

    req.session.status = 'success';
    req.session.message = 'Profile photo updated successfully!';

    sendApiRedirect(req, res, '/account');
  } catch (err) {
    console.error('Upload profile image error:', err);

    req.session.status = 'error';
    req.session.message = 'Server error while uploading the image.';

    sendApiRedirect(req, res, '/account', HttpStatus.BAD_REQUEST);
  }
};

export const profileImageDelete = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({
        success: false,
        message: 'User session expired. Please log in again.',
      });
      return;
    }

    const user = await profileRepository.findUserById(userId);

    if (!user || !user.profileImage) {
      res.json({
        success: false,
        message: 'No profile image to delete.',
      });
      return;
    }

    try {
      const publicId = extractCloudinaryPublicId(user.profileImage);
      if (publicId) {
        await cloudinary.uploader.destroy(`${CLOUDINARY_UPLOAD_FOLDER}/${publicId}`);
      }
    } catch (err) {
      console.error('Cloudinary delete failed:', err);
    }

    user.profileImage = null;
    await user.save();

    if (typeof req.session.user === 'object' && req.session.user !== null) {
      req.session.user.profileImage = null;
    }

    req.session.status = 'error';
    req.session.message = 'Profile photo removed successfully!';
    res.json({
      success: true,
      message: 'Profile photo removed successfully.',
    });
  } catch (err) {
    console.error('Delete profile image error:', err);

    res.status(HttpStatus.BAD_REQUEST).json({
      success: false,
      message: 'Server error while deleting the image.',
    });
  }
};
