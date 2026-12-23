import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import type { ILogger } from '../../integrations/interfaces/index.js';
import {
  createRequestContextMiddleware,
  resolveLocaleFromHeader,
} from '../request-context.middleware.js';

describe('request context and HTTP logging middleware', () => {
  it('resolves supported locales from Accept-Language and falls back to en', () => {
    expect(resolveLocaleFromHeader('fr-CA,fr;q=0.9,en;q=0.8')).toBe('fr');
    expect(resolveLocaleFromHeader('en-US,en;q=0.9')).toBe('en');
    expect(resolveLocaleFromHeader('es-MX,de;q=0.8')).toBe('en');
    expect(resolveLocaleFromHeader(undefined)).toBe('en');
  });

  it('assigns correlation requestId, sets X-Request-Id, and logs HTTP completion', () => {
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const middleware = createRequestContextMiddleware(logger, 'en');

    const headers: Record<string, string> = {
      'accept-language': 'fr-CA',
    };
    const req = {
      method: 'GET',
      path: '/api/health',
      originalUrl: '/api/health',
      userId: 'user_42',
      header: (name: string) => headers[name.toLowerCase()],
    } as unknown as Request;

    const emitter = new EventEmitter();
    const res = Object.assign(emitter, {
      statusCode: 200,
      setHeader: vi.fn(),
    }) as unknown as Response;

    const next = vi.fn();
    middleware(req, res, next);

    expect(req.requestId).toMatch(/^req_/);
    expect(req.locale).toBe('fr');
    expect(res.setHeader).toHaveBeenCalledWith('X-Request-Id', req.requestId);
    expect(next).toHaveBeenCalledOnce();

    emitter.emit('finish');
    expect(logger.info).toHaveBeenCalledWith(
      'HTTP request completed',
      expect.objectContaining({
        requestId: req.requestId,
        method: 'GET',
        path: '/api/health',
        statusCode: 200,
        locale: 'fr',
        userId: 'user_42',
      }),
    );
  });

  it('preserves safe inbound X-Request-Id and rejects unsafe values', () => {
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const middleware = createRequestContextMiddleware(logger);

    const reqValid = {
      method: 'GET',
      path: '/api/health',
      header: (n: string) => (n === 'x-request-id' ? 'trace_abc-123' : undefined),
    } as unknown as Request;
    const resValid = Object.assign(new EventEmitter(), {
      statusCode: 200,
      setHeader: vi.fn(),
    }) as unknown as Response;
    middleware(reqValid, resValid, vi.fn());
    expect(reqValid.requestId).toBe('trace_abc-123');

    const reqUnsafe = {
      method: 'GET',
      path: '/api/health',
      header: (n: string) => (n === 'x-request-id' ? 'bad id\nwith spaces' : undefined),
    } as unknown as Request;
    const resUnsafe = Object.assign(new EventEmitter(), {
      statusCode: 200,
      setHeader: vi.fn(),
    }) as unknown as Response;
    middleware(reqUnsafe, resUnsafe, vi.fn());
    expect(reqUnsafe.requestId).toMatch(/^req_/);
  });
});
