import { ERROR_CODES } from '@careerpilot/shared';
import type {
  ErrorRequestHandler,
  NextFunction,
  Request,
  Response,
} from 'express';
import { ZodError } from 'zod';
import type { ILogger } from '../integrations/interfaces/index.js';
import { AppError } from './app-error.js';

export function notFoundHandler(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(
    AppError.notFound(
      ERROR_CODES.NOT_FOUND,
      `Route ${req.method} ${req.path} not found`,
    ),
  );
}

export function createErrorHandler(logger: ILogger): ErrorRequestHandler {
  return (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const requestId = req.requestId ?? 'unknown';

    if (err instanceof AppError) {
      if (err.statusCode >= 500) {
        logger.error('Application error', {
          requestId,
          code: err.code,
          statusCode: err.statusCode,
          message: err.message,
        });
      } else {
        logger.warn('Client request error', {
          requestId,
          code: err.code,
          statusCode: err.statusCode,
        });
      }

      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
        requestId,
      });
      return;
    }

    if (err instanceof ZodError) {
      const details = err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      logger.warn('Validation error', { requestId, count: details.length });

      res.status(400).json({
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Request validation failed',
          details,
        },
        requestId,
      });
      return;
    }

    logger.error('Unhandled server error', {
      requestId,
      errorName: err instanceof Error ? err.name : 'UnknownError',
      errorMessage: err instanceof Error ? err.message : String(err),
    });

    res.status(500).json({
      error: {
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: 'An unexpected error occurred',
        details: [],
      },
      requestId,
    });
  };
}
