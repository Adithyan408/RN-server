import type { Request } from 'express';

/** Extracts a single string value from an Express 5 route parameter. */
export const getParam = (value: string | string[] | undefined): string | undefined => {
  return Array.isArray(value) ? value[0] : value;
};

/** Determines whether the client expects a JSON response rather than HTML/redirects. */
export const wantsJson = (req: Request): boolean => {
  const accept = req.headers.accept ?? '';
  return accept.includes('application/json') || req.xhr;
};
