import type { NextFunction, Request, Response } from 'express';
import User from '../modules/users modules/user/user.model.js';
import type { UserLean } from '../modules/users modules/user/user.types.js';
import { extractSessionUserId } from '../shared/utils/session.js';

export default async function userSessionMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = extractSessionUserId(req.session.user);

    if (userId) {
      const user = await User.findById(userId)
        .select('-cart -orderHistory -searchHistory -savedBlogs -newPassword')
        .lean<UserLean>()
        .exec();
      res.locals.user = user ?? null;
    } else {
      res.locals.user = null;
    }

    next();
  } catch (err) {
    console.error('Error in userSessionMiddleware:', err);
    res.locals.user = null;
    next();
  }
}
