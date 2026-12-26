import {
  loginSchema,
  RATE_LIMIT_DEFAULTS,
  registerSchema,
} from '@careerpilot/shared';
import { Router, type Request, type Response } from 'express';
import { createRequireAuth } from '../../middleware/auth.middleware.js';
import { createRateLimiter } from '../../middleware/rate-limit.middleware.js';
import type { AuthService } from './auth.service.js';
import type { TokenService } from './token.service.js';

export const REFRESH_COOKIE_NAME = 'careerpilot_refresh_token';

export function readCookie(
  cookieHeader: string | undefined,
  cookieName: string,
): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === cookieName) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export interface AuthRouterOptions {
  readonly authService: AuthService;
  readonly tokenService: TokenService;
  readonly isProduction: boolean;
  readonly rateLimitMax?: number;
}

export function createAuthRouter(options: AuthRouterOptions): Router {
  const router = Router();
  const requireAuth = createRequireAuth(options.tokenService);
  const authRateLimiter = createRateLimiter({
    windowMs: RATE_LIMIT_DEFAULTS.AUTH_WINDOW_MS,
    maxRequests: options.rateLimitMax ?? RATE_LIMIT_DEFAULTS.AUTH_MAX_REQUESTS,
  });

  const setRefreshCookie = (res: Response, token: string): void => {
    res.cookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: options.isProduction,
      sameSite: 'lax',
      path: '/api/auth',
      maxAge: options.tokenService.getRefreshTtlMs(),
    });
  };

  const clearRefreshCookie = (res: Response): void => {
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: options.isProduction,
      sameSite: 'lax',
      path: '/api/auth',
    });
  };

  router.post('/register', authRateLimiter, async (req: Request, res: Response, next) => {
    try {
      const dto = registerSchema.parse(req.body);
      const session = await options.authService.register(dto);
      setRefreshCookie(res, session.refreshToken);
      res.status(201).json({
        data: {
          accessToken: session.accessToken,
          user: session.user,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/login', authRateLimiter, async (req: Request, res: Response, next) => {
    try {
      const dto = loginSchema.parse(req.body);
      const session = await options.authService.login(dto);
      setRefreshCookie(res, session.refreshToken);
      res.status(200).json({
        data: {
          accessToken: session.accessToken,
          user: session.user,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/refresh', authRateLimiter, async (req: Request, res: Response, next) => {
    try {
      const rawToken =
        readCookie(req.header('cookie'), REFRESH_COOKIE_NAME) ?? '';
      const session = await options.authService.refresh(rawToken);
      setRefreshCookie(res, session.refreshToken);
      res.status(200).json({
        data: {
          accessToken: session.accessToken,
          user: session.user,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/logout', async (req: Request, res: Response, next) => {
    try {
      const rawToken = readCookie(req.header('cookie'), REFRESH_COOKIE_NAME);
      await options.authService.logout(rawToken);
      clearRefreshCookie(res);
      res.status(200).json({ data: { loggedOut: true } });
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', requireAuth, async (req: Request, res: Response, next) => {
    try {
      const user = await options.authService.getCurrentUser(req.userId!);
      res.status(200).json({ data: { user } });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
