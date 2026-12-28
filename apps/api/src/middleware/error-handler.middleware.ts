import {
  DEFAULT_LOCALE,
  ERROR_CODES,
  type Locale,
} from '@careerpilot/shared';
import type {
  ErrorRequestHandler,
  NextFunction,
  Request,
  Response,
} from 'express';
import { ZodError } from 'zod';
import type { ILogger } from '../integrations/interfaces/index.js';
import { AppError } from './app-error.js';

const LOCALIZED_ERROR_MESSAGES: Record<
  Locale,
  {
    readonly validationFailed: string;
    readonly internalError: string;
    readonly notFound: (method: string, path: string) => string;
  }
> = {
  en: {
    validationFailed: 'Request validation failed',
    internalError: 'An unexpected error occurred',
    notFound: (method, path) => `Route ${method} ${path} not found`,
  },
  fr: {
    validationFailed: 'Échec de la validation des données de la requête',
    internalError: 'Une erreur inattendue est survenue',
    notFound: (method, path) => `La route ${method} ${path} est introuvable`,
  },
};

function getMessages(req: Request) {
  return LOCALIZED_ERROR_MESSAGES[req.locale ?? DEFAULT_LOCALE];
}

export function notFoundHandler(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(
    AppError.notFound(
      ERROR_CODES.NOT_FOUND,
      getMessages(req).notFound(req.method, req.path),
    ),
  );
}

export function createErrorHandler(logger: ILogger): ErrorRequestHandler {
  return (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const requestId = req.requestId ?? 'unknown';
    const messages = getMessages(req);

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
          message: messages.validationFailed,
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
        message: messages.internalError,
        details: [],
      },
      requestId,
    });
  };
}
