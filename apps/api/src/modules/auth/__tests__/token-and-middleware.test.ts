import { ERROR_CODES } from '@careerpilot/shared';
import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../middleware/app-error.js';
import { createRequireAuth } from '../../../middleware/auth.middleware.js';
import { createRateLimiter } from '../../../middleware/rate-limit.middleware.js';
import { parseDurationMs, TokenService } from '../token.service.js';

describe('TokenService, requireAuth, and createRateLimiter', () => {
  const tokenService = new TokenService({
    accessSecret: 'super-secret-access-key-1234',
    accessTtl: '15m',
    refreshTtl: '7d',
  });

  it('parses duration strings and rejects invalid formats', () => {
    expect(parseDurationMs('15m')).toBe(15 * 60 * 1000);
    expect(parseDurationMs('7d')).toBe(7 * 24 * 60 * 60 * 1000);
    expect(parseDurationMs('30s')).toBe(30 * 1000);
    expect(parseDurationMs('2h')).toBe(2 * 60 * 60 * 1000);
    expect(() => parseDurationMs('invalid')).toThrow();
    expect(() => parseDurationMs('0m')).toThrow();
  });

  it('signs and verifies HS256 access tokens, detects tampering and expiration', () => {
    const now = 1_700_000_000_000;
    const token = tokenService.signAccessToken('user-42', now);
    const decoded = tokenService.verifyAccessToken(token, now + 1000);
    expect(decoded.sub).toBe('user-42');

    // Tampered token
    expect(() => tokenService.verifyAccessToken(`${token}x`, now)).toThrow(
      AppError,
    );

    // Expired token
    try {
      tokenService.verifyAccessToken(token, now + 16 * 60 * 1000);
      expect.fail('Expected expired error');
    } catch (err) {
      expect((err as AppError).code).toBe(ERROR_CODES.AUTH_TOKEN_EXPIRED);
    }

    // Refresh token hashing is deterministic
    const refresh = tokenService.generateRefreshToken();
    expect(tokenService.hashRefreshToken(refresh.rawToken)).toBe(
      refresh.tokenHash,
    );
    expect(tokenService.getRefreshTtlMs()).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('attaches req.userId in requireAuth and rejects missing/invalid Bearer headers', () => {
    const middleware = createRequireAuth(tokenService);
    const validToken = tokenService.signAccessToken('user-99');

    const reqValid = {
      header: (n: string) =>
        n.toLowerCase() === 'authorization' ? `Bearer ${validToken}` : undefined,
    } as unknown as Request;
    const nextValid = vi.fn();
    middleware(reqValid, {} as Response, nextValid);
    expect(reqValid.userId).toBe('user-99');
    expect(nextValid).toHaveBeenCalledWith();

    const reqMissing = { header: () => undefined } as unknown as Request;
    const nextMissing = vi.fn();
    middleware(reqMissing, {} as Response, nextMissing);
    expect((nextMissing.mock.calls[0]?.[0] as AppError).statusCode).toBe(401);
  });

  it('enforces maxRequests in createRateLimiter and returns 429 when exceeded', () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
      keyGenerator: () => 'client-1',
    });
    const res = { setHeader: vi.fn() } as unknown as Response;
    const next1 = vi.fn();
    const next2 = vi.fn();
    const next3 = vi.fn();

    limiter({} as Request, res, next1);
    limiter({} as Request, res, next2);
    limiter({} as Request, res, next3);

    expect(next1).toHaveBeenCalledWith();
    expect(next2).toHaveBeenCalledWith();
    const err = next3.mock.calls[0]?.[0] as AppError;
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(429);
    expect(err.code).toBe(ERROR_CODES.RATE_LIMIT_EXCEEDED);
  });
});
