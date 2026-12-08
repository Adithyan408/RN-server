import type { Request, Response } from 'express';
import type { QueryFilter } from 'mongoose';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import User from '../../users modules/user/user.model.js';
import { couponRepository } from './coupon.repository.js';
import type {
  AddCouponBody,
  CouponIdQuery,
  CouponListQuery,
  ICoupon,
  UpdateCouponBody,
} from './coupon.types.js';

export const loadCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    const query = req.query as CouponListQuery;
    const page = Number(query.page) || 1;
    const limit = 10;
    const skip = (page - 1) * limit;
    const search = typeof query.search === 'string' ? query.search.trim() : undefined;

    const filter: QueryFilter<ICoupon> = {};
    if (search) {
      filter.code = { $regex: search, $options: 'i' };
    }

    const [coupons, count] = await Promise.all([
      couponRepository.findPaginatedLean(filter, skip, limit),
      couponRepository.count(filter),
    ]);

    const totalPages = Math.ceil(count / limit);
    const status = req.session.status;
    req.session.status = null;

    sendApiResponse(res, 'coupon', {
      data: coupons,
      totalPages,
      currentPage: page,
      status,
      search,
    });
  } catch (error) {
    console.error('Load Coupon Error:', error);
    sendApiRedirect(req, res, '/admin/error', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const loadAddCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    const users = await User.find({}, 'name email').lean().exec();
    sendApiResponse(res, 'addCoupon', { users });
  } catch (error) {
    console.log('Error loading add coupon page:', error);
    sendApiRedirect(req, res, '/admin/error', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const postAddCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    const { code, discount, start, expiry, minPurchase, maxDiscount } =
      req.body as Partial<AddCouponBody>;

    if (!code || !discount || !expiry) {
      req.session.status = {
        type: 'error',
        message: 'All fields are required',
      };
      sendApiRedirect(req, res, '/admin/coupon/addCoupon', HttpStatus.BAD_REQUEST);
      return;
    }

    const expiryDate = new Date(expiry);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startDate = start ? new Date(start) : today;
    startDate.setHours(0, 0, 0, 0);

    if (Number.isNaN(expiryDate.getTime()) || expiryDate <= today) {
      req.session.status = {
        type: 'error',
        message: 'Expiry date must be a future date!',
      };
      sendApiRedirect(req, res, '/admin/coupon/addCoupon', HttpStatus.BAD_REQUEST);
      return;
    }

    if (expiryDate <= startDate) {
      req.session.status = 'Expiry date must be later than start date!';
      sendApiRedirect(req, res, '/admin/coupon', HttpStatus.BAD_REQUEST);
      return;
    }

    const normalizedCode = code.trim().toUpperCase();
    const existingCoupon = await couponRepository.findByCode(normalizedCode);

    if (existingCoupon) {
      req.session.status = 'Coupon code already exists!';
      sendApiRedirect(req, res, '/admin/coupon/addCoupon', HttpStatus.BAD_REQUEST);
      return;
    }

    await couponRepository.create({
      code: normalizedCode,
      discount: Number(discount),
      expiry: expiryDate,
      start: startDate,
      userId: null,
      minPurchase: Number(minPurchase) || 0,
      maxDiscount: maxDiscount !== undefined && maxDiscount !== '' ? Number(maxDiscount) : null,
      type: 'general',
    });

    req.session.status = {
      type: 'success',
      message: 'Coupon updated successfully!',
    };

    sendApiRedirect(req, res, '/admin/coupon');
  } catch (error) {
    console.error('Error adding coupon:', error);
    req.session.status = 'Error creating coupon!';
    sendApiRedirect(req, res, '/admin/coupon/addCoupon', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const updateCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, code, discount, minPurchase, expiry, maxDiscount, start } =
      req.body as Partial<UpdateCouponBody>;

    if (!id || !code || !expiry) {
      req.session.status = 'Invalid coupon ID';
      sendApiRedirect(req, res, '/admin/coupon', HttpStatus.BAD_REQUEST);
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startDate = start ? new Date(start) : today;
    startDate.setHours(0, 0, 0, 0);

    const expiryDate = new Date(expiry);
    expiryDate.setHours(0, 0, 0, 0);

    if (Number.isNaN(expiryDate.getTime()) || expiryDate <= today) {
      req.session.status = 'Expiry date must be a future date!';
      sendApiRedirect(req, res, '/admin/coupon', HttpStatus.BAD_REQUEST);
      return;
    }

    if (expiryDate <= startDate) {
      req.session.status = 'Expiry date must be later than start date!';
      sendApiRedirect(req, res, '/admin/coupon', HttpStatus.BAD_REQUEST);
      return;
    }

    const coupon = await couponRepository.findById(id);
    if (!coupon) {
      req.session.status = 'Coupon not found!';
      sendApiRedirect(req, res, '/admin/coupon', HttpStatus.NOT_FOUND);
      return;
    }

    coupon.code = code.trim().toUpperCase();
    coupon.discount = Number(discount);
    coupon.minPurchase = Number(minPurchase) || 0;
    coupon.maxDiscount =
      maxDiscount !== undefined && maxDiscount !== '' ? Number(maxDiscount) : null;
    coupon.expiry = expiryDate;
    coupon.start = startDate;

    await coupon.save();

    req.session.status = 'Coupon updated successfully!';
    sendApiRedirect(req, res, '/admin/coupon');
  } catch (error) {
    console.log('Error updating coupon:', error);
    req.session.status = 'Error updating coupon!';
    sendApiRedirect(req, res, '/admin/coupon', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const deleteCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.query as CouponIdQuery;

    if (!id) {
      req.session.status = {
        type: 'error',
        message: 'Invalid coupon ID',
      };
      sendApiRedirect(req, res, '/admin/coupon', HttpStatus.BAD_REQUEST);
      return;
    }

    const deleted = await couponRepository.deleteById(id);

    if (!deleted) {
      req.session.status = {
        type: 'error',
        message: ' coupon not Found',
      };
      sendApiRedirect(req, res, '/admin/coupon', HttpStatus.NOT_FOUND);
      return;
    }

    req.session.status = {
      type: 'success',
      message: 'Coupon deleted successfully',
    };

    sendApiRedirect(req, res, '/admin/coupon');
  } catch (error) {
    console.log('Error deleting coupon:', error);
    req.session.status = 'Error deleting coupon!';
    sendApiRedirect(req, res, '/admin/coupon', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};
