import { HttpStatus, type HttpStatusCode } from '../constants/httpStatus.js';

export class AppError extends Error {
  public readonly statusCode: HttpStatusCode | number;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: HttpStatusCode | number = HttpStatus.INTERNAL_SERVER_ERROR,
    isOperational = true,
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, new.target);
  }
}
