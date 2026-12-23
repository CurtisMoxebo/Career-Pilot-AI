import { ERROR_CODES, type ErrorCode } from '@careerpilot/shared';

export interface ErrorDetail {
  readonly field?: string;
  readonly message: string;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly statusCode: number;
  readonly details: readonly ErrorDetail[];

  constructor(
    code: ErrorCode,
    statusCode: number,
    message: string,
    details: readonly ErrorDetail[] = [],
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }

  static badRequest(
    code: ErrorCode = ERROR_CODES.VALIDATION_ERROR,
    message = 'Invalid request',
    details: readonly ErrorDetail[] = [],
  ): AppError {
    return new AppError(code, 400, message, details);
  }

  static unauthorized(
    code: ErrorCode = ERROR_CODES.AUTH_UNAUTHORIZED,
    message = 'Authentication required',
  ): AppError {
    return new AppError(code, 401, message);
  }

  static forbidden(
    code: ErrorCode = ERROR_CODES.FORBIDDEN,
    message = 'Access denied',
  ): AppError {
    return new AppError(code, 403, message);
  }

  static notFound(
    code: ErrorCode = ERROR_CODES.NOT_FOUND,
    message = 'Resource not found',
  ): AppError {
    return new AppError(code, 404, message);
  }

  static conflict(code: ErrorCode, message = 'Resource conflict'): AppError {
    return new AppError(code, 409, message);
  }

  static tooManyRequests(
    message = 'Too many requests',
  ): AppError {
    return new AppError(ERROR_CODES.RATE_LIMIT_EXCEEDED, 429, message);
  }
}
