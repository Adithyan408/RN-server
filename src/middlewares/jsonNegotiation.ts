import type { NextFunction, Request, Response } from 'express';
import { HttpStatus } from '../shared/constants/httpStatus.js';
import type { SessionStatusMessage } from '../shared/interfaces/express.js';
import { wantsJson } from '../shared/utils/request.js';

const sanitizeUserObject = (value: unknown): unknown => {
  if (!value || typeof value !== 'object') {
    return value;
  }

  const raw =
    'toObject' in value && typeof (value as { toObject: () => unknown }).toObject === 'function'
      ? (value as { toObject: () => Record<string, unknown> }).toObject()
      : { ...(value as Record<string, unknown>) };

  if ('password' in raw) {
    const hasPassword = Boolean(raw.password);
    delete raw.password;
    raw.hasPassword = hasPassword;
  }

  return raw;
};

const isSessionStatusError = (status: string | SessionStatusMessage | null | undefined): boolean => {
  if (!status) return false;
  if (typeof status === 'object') {
    return status.type === 'error';
  }
  return /(error|invalid|must|not found|already|expired|required|failed|blocked|invalide)/i.test(
    status,
  );
};

const hasErrorInRedirectUrl = (url: string): boolean => {
  return /(error=|status=error|status=notfound|\/payment-failed|\/pageerror|\/notfound|\/notFound|\/admin\/error)/i.test(
    url,
  );
};

/**
 * Intercepts res.render and res.redirect when the client requests JSON
 * (Accept: application/json or XHR) so existing Express services work
 * seamlessly with both SSR views and the React SPA without altering routes.
 */
export const jsonNegotiationMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  if (!wantsJson(req)) {
    next();
    return;
  }

  res.render = ((view: string, options?: Record<string, unknown>) => {
    const dataObj =
      options && typeof options === 'object' ? { ...options } : {};

    if ('user' in dataObj) {
      dataObj.user = sanitizeUserObject(dataObj.user);
    }

    const errorsObj = dataObj.errors as Record<string, unknown> | undefined;
    const hasValidationErrors =
      Boolean(errorsObj && typeof errorsObj === 'object' && Object.keys(errorsObj).length > 0) ||
      Boolean(dataObj.errorMessage) ||
      Boolean(dataObj.error) ||
      (res.statusCode >= HttpStatus.BAD_REQUEST) ||
      (['notFound', '404', 'error', 'admin-error'].includes(view));

    const extraRazorpay =
      view === 'payment' || view === 'wallet'
        ? { razorpayKey: process.env.RAZO_API_KEY ?? '' }
        : {};

    const payload = {
      success: !hasValidationErrors,
      view,
      user: sanitizeUserObject(res.locals.user ?? null),
      cartCount: res.locals.cartCount ?? 0,
      breadcrumbs: res.locals.breadcrumbs ?? [],
      ...extraRazorpay,
      ...dataObj,
    };

    res.json(payload);
  }) as Response['render'];

  res.redirect = ((statusOrUrl: number | string, maybeUrl?: string) => {
    const explicitStatus = typeof statusOrUrl === 'number' ? statusOrUrl : undefined;
    const targetUrl = typeof statusOrUrl === 'number' ? (maybeUrl ?? '/') : statusOrUrl;

    const sessionMessage = req.session?.message ?? undefined;
    const sessionStatus = req.session?.status ?? undefined;
    if (req.session) {
      if (req.session.message) req.session.message = null;
      if (req.session.status) req.session.status = null;
    }

    const isErrorRedirect =
      (explicitStatus !== undefined && explicitStatus >= HttpStatus.BAD_REQUEST) ||
      res.statusCode >= HttpStatus.BAD_REQUEST ||
      Boolean(sessionMessage) ||
      isSessionStatusError(sessionStatus) ||
      hasErrorInRedirectUrl(targetUrl);

    const responseStatus =
      explicitStatus && explicitStatus >= HttpStatus.BAD_REQUEST
        ? explicitStatus
        : res.statusCode >= HttpStatus.BAD_REQUEST
          ? res.statusCode
          : isErrorRedirect
            ? HttpStatus.BAD_REQUEST
            : HttpStatus.OK;

    const resolvedMessage =
      sessionMessage ??
      (typeof sessionStatus === 'object' && sessionStatus !== null
        ? sessionStatus.message
        : typeof sessionStatus === 'string'
          ? sessionStatus
          : undefined);

    res.status(responseStatus).json({
      success: !isErrorRedirect,
      redirectTo: targetUrl,
      ...(resolvedMessage ? { message: resolvedMessage } : {}),
      ...(sessionStatus !== undefined ? { status: sessionStatus } : {}),
    });
  }) as Response['redirect'];

  next();
};
