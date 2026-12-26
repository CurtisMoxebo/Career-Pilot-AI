import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { AppError } from './app-error.js';

export interface RateLimiterOptions {
  readonly windowMs: number;
  readonly maxRequests: number;
  readonly keyGenerator?: (req: Request) => string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: RateLimiterOptions): RequestHandler {
  const buckets = new Map<string, Bucket>();
  const getKey = options.keyGenerator ?? ((req: Request) => req.ip || 'unknown');

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = getKey(req);
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(options.maxRequests - 1));
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      next(AppError.tooManyRequests());
      return;
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader(
      'X-RateLimit-Remaining',
      String(options.maxRequests - existing.count),
    );
    next();
  };
}
