import type { CookieOptions as ExpressCookieOptions } from 'express';
import type { CookieOptions } from 'express-session';

const DEFAULT_SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Determines whether session cookies should require HTTPS and cross-site delivery (Vercel + Render). */
export const shouldUseSecureCrossSiteCookies = (): boolean => {
  if (process.env.COOKIE_SECURE === 'true') {
    return true;
  }
  if (process.env.COOKIE_SECURE === 'false') {
    return false;
  }
  if (process.env.NODE_ENV !== 'production') {
    return false;
  }

  return Boolean(
    process.env.RENDER === 'true' ||
      process.env.RENDER_EXTERNAL_URL?.startsWith('https://') ||
      process.env.CLIENT_URL?.startsWith('https://') ||
      process.env.CORS_ORIGIN?.includes('https://'),
  );
};

/** Returns session cookie settings aligned with local HTTP dev and HTTPS Vercel/Render production. */
export const getSessionCookieOptions = (maxAgeMs = DEFAULT_SESSION_MAX_AGE_MS): CookieOptions => {
  const secure = shouldUseSecureCrossSiteCookies();
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
};

/** Returns matching attributes for `res.clearCookie` so cross-site cookies clear reliably on logout. */
export const getClearCookieOptions = (): ExpressCookieOptions => {
  const secure = shouldUseSecureCrossSiteCookies();
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  };
};
