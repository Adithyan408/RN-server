import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpStatus } from '../shared/constants/httpStatus.js';
import type { HttpError } from '../shared/interfaces/express.js';

/** Handles requests that do not match any registered route. */
export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(HttpStatus.NOT_FOUND).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

/** Global Express error handler. */
export const errorHandler: ErrorRequestHandler = (err: HttpError, _req, res, _next) => {
  const statusCode =
    err.statusCode && err.statusCode >= HttpStatus.BAD_REQUEST
      ? err.statusCode
      : HttpStatus.INTERNAL_SERVER_ERROR;
  const message = err.message || 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    message,
  });
};
