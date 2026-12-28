import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ERROR_CODES } from '@careerpilot/shared';
import type { ILogger } from '../../integrations/interfaces/index.js';
import { AppError } from '../app-error.js';
import {
  createErrorHandler,
  notFoundHandler,
} from '../error-handler.middleware.js';

function createMockLogger(): ILogger {
  return {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

function createMockRes() {
  const status = vi.fn().mockReturnThis();
  const json = vi.fn().mockReturnThis();
  return { status, json } as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

describe('AppError and centralized error handler', () => {
  it('constructs typed AppError helpers with proper HTTP status codes', () => {
    expect(AppError.badRequest().statusCode).toBe(400);
    expect(AppError.unauthorized().statusCode).toBe(401);
    expect(AppError.forbidden().statusCode).toBe(403);
    expect(AppError.notFound().statusCode).toBe(404);
    expect(AppError.conflict(ERROR_CODES.AUTH_EMAIL_ALREADY_EXISTS).statusCode).toBe(409);
    expect(AppError.tooManyRequests().statusCode).toBe(429);
  });

  it('formats AppError into a consistent i18n error envelope with requestId', () => {
    const logger = createMockLogger();
    const handler = createErrorHandler(logger);
    const req = { requestId: 'req_123' } as Request;
    const res = createMockRes();

    handler(
      AppError.unauthorized(ERROR_CODES.AUTH_INVALID_CREDENTIALS, 'Bad login'),
      req,
      res,
      vi.fn(),
    );

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: ERROR_CODES.AUTH_INVALID_CREDENTIALS,
        message: 'Bad login',
        details: [],
      },
      requestId: 'req_123',
    });
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('maps ZodError to 400 VALIDATION_ERROR with field-level details', () => {
    const logger = createMockLogger();
    const handler = createErrorHandler(logger);
    const req = { requestId: 'req_zod' } as Request;
    const res = createMockRes();

    const parsed = z.object({ email: z.string().email() }).safeParse({ email: 'bad' });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      handler(parsed.error, req, res, vi.fn());
    }

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: ERROR_CODES.VALIDATION_ERROR,
          details: [expect.objectContaining({ field: 'email' })],
        }),
        requestId: 'req_zod',
      }),
    );
  });

  it('maps unexpected errors to 500 INTERNAL_SERVER_ERROR without leaking internals', () => {
    const logger = createMockLogger();
    const handler = createErrorHandler(logger);
    const req = { requestId: 'req_500' } as Request;
    const res = createMockRes();

    handler(new Error('sensitive db stack'), req, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: {
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: 'An unexpected error occurred',
        details: [],
      },
      requestId: 'req_500',
    });
    expect(logger.error).toHaveBeenCalledOnce();
  });

  it('forwards unmatched routes to AppError.notFound via notFoundHandler', () => {
    const req = { method: 'GET', path: '/api/missing' } as Request;
    const next = vi.fn() as unknown as NextFunction;

    notFoundHandler(req, createMockRes(), next);

    const passedError = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(passedError).toBeInstanceOf(AppError);
    expect((passedError as AppError).statusCode).toBe(404);
    expect((passedError as AppError).code).toBe(ERROR_CODES.NOT_FOUND);
  });

  it('localizes ZodError, 404, and 500 messages when req.locale is fr', () => {
    const logger = createMockLogger();
    const handler = createErrorHandler(logger);

    const parsed = z.object({ email: z.string().email() }).safeParse({ email: 'bad' });
    expect(parsed.success).toBe(false);
    const res400 = createMockRes();
    if (!parsed.success) {
      handler(parsed.error, { requestId: 'req_fr_400', locale: 'fr' } as Request, res400, vi.fn());
    }
    expect(res400.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Échec de la validation des données de la requête',
        }),
      }),
    );

    const res500 = createMockRes();
    handler(new Error('boom'), { requestId: 'req_fr_500', locale: 'fr' } as Request, res500, vi.fn());
    expect(res500.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: ERROR_CODES.INTERNAL_SERVER_ERROR,
          message: 'Une erreur inattendue est survenue',
        }),
      }),
    );

    const next = vi.fn() as unknown as NextFunction;
    notFoundHandler(
      { method: 'GET', path: '/api/inexistant', locale: 'fr' } as Request,
      createMockRes(),
      next,
    );
    const notFoundErr = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as AppError;
    expect(notFoundErr.message).toContain('introuvable');
  });
});
