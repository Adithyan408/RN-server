import type { NextFunction, Request, Response } from 'express';
import User from '../modules/users modules/user/user.model.js';
import { HttpStatus } from '../shared/constants/httpStatus.js';
import { extractSessionUserId } from '../shared/utils/session.js';

const rejectUnauthenticated = (
  _req: Request,
  res: Response,
  redirectPath: string,
  message: string,
): void => {
  res.status(HttpStatus.UNAUTHORIZED).json({
    success: false,
    authenticated: false,
    message,
    redirectTo: redirectPath,
  });
};

export const userAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      rejectUnauthenticated(req, res, '/login', 'Authentication required');
      return;
    }

    // Reuse user loaded earlier in userSessionMiddleware to avoid a redundant DB query.
    const localsUser = res.locals.user as { _id?: unknown; isBlocked?: boolean } | null | undefined;
    const user =
      localsUser && String(localsUser._id) === String(userId)
        ? localsUser
        : await User.findById(userId).select('_id isBlocked').lean().exec();

    if (!user || user.isBlocked) {
      req.session.destroy(() => {
        rejectUnauthenticated(
          req,
          res,
          '/login',
          user?.isBlocked ? 'User is Blocked by Admin' : 'Authentication required',
        );
      });
      return;
    }

    next();
  } catch (err) {
    console.log('Auth error:', err);
    rejectUnauthenticated(req, res, '/login', 'Authentication failed');
  }
};

export const adminAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.session.admin || !req.session.adminData) {
      rejectUnauthenticated(req, res, '/admin/login', 'Admin authentication required');
      return;
    }

    const admin = await User.findOne({
      _id: req.session.adminData._id,
      isAdmin: true,
    })
      .select('_id')
      .lean()
      .exec();

    if (!admin) {
      rejectUnauthenticated(req, res, '/admin/login', 'Admin authentication required');
      return;
    }

    next();
  } catch (error) {
    console.error('Admin Auth Error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Admin authentication error',
      redirectTo: '/admin/pageerror',
    });
  }
};
