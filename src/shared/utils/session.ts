import type { Types } from 'mongoose';
import type { SessionUser } from '../interfaces/express.js';

/** Extracts the user ID from either a session user object or a raw ID string. */
export const extractSessionUserId = (
  sessionUser: SessionUser | string | null | undefined,
): Types.ObjectId | string | undefined => {
  if (!sessionUser) {
    return undefined;
  }
  return typeof sessionUser === 'object' ? sessionUser._id : sessionUser;
};
