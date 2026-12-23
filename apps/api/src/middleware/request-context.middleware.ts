import { randomUUID } from 'node:crypto';
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type Locale,
} from '@careerpilot/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ILogger } from '../integrations/interfaces/index.js';

const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;

export function resolveLocaleFromHeader(
  acceptLanguage: string | undefined,
  fallback: Locale = DEFAULT_LOCALE,
): Locale {
  if (!acceptLanguage) return fallback;

  const candidates = acceptLanguage
    .split(',')
    .map((part) => part.split(';')[0]?.trim().toLowerCase().slice(0, 2))
    .filter((code): code is string => Boolean(code));

  for (const code of candidates) {
    if ((SUPPORTED_LOCALES as readonly string[]).includes(code)) {
      return code as Locale;
    }
  }
  return fallback;
}

export function createRequestContextMiddleware(
  logger: ILogger,
  defaultLocale: Locale = DEFAULT_LOCALE,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const inboundId = req.header('x-request-id')?.trim();
    const requestId =
      inboundId && SAFE_REQUEST_ID_PATTERN.test(inboundId)
        ? inboundId
        : `req_${randomUUID()}`;

    req.requestId = requestId;
    req.locale = resolveLocaleFromHeader(
      req.header('accept-language'),
      defaultLocale,
    );
    res.setHeader('X-Request-Id', requestId);

    const startedAt = Date.now();
    res.on('finish', () => {
      const durationMs = Date.now() - startedAt;
      logger.info('HTTP request completed', {
        requestId,
        method: req.method,
        path: req.originalUrl || req.path,
        statusCode: res.statusCode,
        durationMs,
        locale: req.locale,
        ...(req.userId ? { userId: req.userId } : {}),
      });
    });

    next();
  };
}
