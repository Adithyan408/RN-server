import type { NextFunction, Request, Response } from 'express';
import { PAYMENT_SAFE_ROUTES } from '../shared/constants/payment.js';
import { clearPaymentState } from '../shared/utils/paymentCache.js';
import { extractSessionUserId } from '../shared/utils/session.js';

export const paymentFlowGuard = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      next();
      return;
    }

    // Only act if user is inside payment flow
    if (!req.session.inPaymentFlow) {
      next();
      return;
    }

    const isRetry = req.query.retry === 'true';

    const isSafeRoute = PAYMENT_SAFE_ROUTES.some((route) =>
      req.path.startsWith(route),
    );

    /**
     * User navigated away from payment flow
     * -> Clear payment state
     */
    if (!isSafeRoute && !isRetry) {
      await clearPaymentState(userId);
      req.session.inPaymentFlow = false;
    }

    next();
  } catch (err) {
    console.error('Payment Flow Guard Error:', err);
    next();
  }
};
