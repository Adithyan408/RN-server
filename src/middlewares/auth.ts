import type { NextFunction, Request, Response } from 'express';
import User from '../modules/users modules/user/user.model.js';
import { extractSessionUserId } from '../shared/utils/session.js';

export const userAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.redirect('/login');
      return;
    }

    const user = await User.findById(userId);

    if (!user || user.isBlocked) {
      req.session.destroy(() => {
        res.redirect('/login');
      });
      return;
    }

    next();
  } catch (err) {
    console.log('Auth error:', err);
    res.redirect('/login');
  }
};

export const adminAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.session.admin || !req.session.adminData) {
      res.redirect('/admin/login');
      return;
    }

    const admin = await User.findOne({
      _id: req.session.adminData._id,
      isAdmin: true,
    });

    if (!admin) {
      res.redirect('/admin/login');
      return;
    }

    next();
  } catch (error) {
    console.error('Admin Auth Error:', error);
    res.redirect('/pageerror');
  }
};
