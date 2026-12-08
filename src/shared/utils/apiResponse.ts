import type { Request, Response } from 'express';
import { HttpStatus } from '../constants/httpStatus.js';
import type { SessionStatusMessage } from '../interfaces/express.js';

export const sanitizeUserObject = (value: unknown): unknown => {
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

const isSessionStatusError = (
  status: string | SessionStatusMessage | null | undefined,
): boolean => {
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
 * Sends a structured JSON API response preserving payload conventions consumed by the React SPA.
 */
export const sendApiResponse = (
  res: Response,
  view: string,
  options?: Record<string, unknown>,
  explicitStatus?: number,
): void => {
  const dataObj = options && typeof options === 'object' ? { ...options } : {};

  if ('user' in dataObj) {
    dataObj.user = sanitizeUserObject(dataObj.user);
  }

  const currentStatus =
    explicitStatus ?? (res.statusCode && res.statusCode !== HttpStatus.OK ? res.statusCode : undefined);

  const errorsObj = dataObj.errors as Record<string, unknown> | undefined;
  const isErrorView = ['notFound', '404', 'error', 'admin-error'].includes(view);
  const hasValidationErrors =
    Boolean(errorsObj && typeof errorsObj === 'object' && Object.keys(errorsObj).length > 0) ||
    Boolean(dataObj.errorMessage) ||
    Boolean(dataObj.error) ||
    (currentStatus !== undefined && currentStatus >= HttpStatus.BAD_REQUEST) ||
    isErrorView;

  const statusCode =
    currentStatus ??
    (['notFound', '404'].includes(view)
      ? HttpStatus.NOT_FOUND
      : ['error', 'admin-error'].includes(view)
        ? HttpStatus.INTERNAL_SERVER_ERROR
        : HttpStatus.OK);

  const extraRazorpay =
    view === 'payment' || view === 'wallet'
      ? { razorpayKey: process.env.RAZO_API_KEY ?? '' }
      : {};

  res.status(statusCode).json({
    success: !hasValidationErrors,
    view,
    user: sanitizeUserObject(res.locals.user ?? null),
    cartCount: res.locals.cartCount ?? 0,
    breadcrumbs: res.locals.breadcrumbs ?? [],
    ...extraRazorpay,
    ...dataObj,
  });
};

/**
 * Sends a JSON redirect-instruction payload for SPA navigation without server-side HTML redirects.
 */
export const sendApiRedirect = (
  req: Request,
  res: Response,
  targetUrl: string,
  explicitStatus?: number,
): void => {
  const sessionMessage = req.session?.message ?? undefined;
  const sessionStatus = req.session?.status ?? undefined;
  if (req.session) {
    if (req.session.message) req.session.message = null;
    if (req.session.status) req.session.status = null;
  }

  const currentStatus =
    explicitStatus ??
    (res.statusCode && res.statusCode >= HttpStatus.BAD_REQUEST ? res.statusCode : undefined);

  const isErrorRedirect =
    (currentStatus !== undefined && currentStatus >= HttpStatus.BAD_REQUEST) ||
    Boolean(sessionMessage) ||
    isSessionStatusError(sessionStatus) ||
    hasErrorInRedirectUrl(targetUrl);

  const responseStatus =
    currentStatus !== undefined && currentStatus >= HttpStatus.BAD_REQUEST
      ? currentStatus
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
};
