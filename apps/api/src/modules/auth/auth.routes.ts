import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  ERROR_CODES,
  forgotPasswordSchema,
  loginSchema,
  OAUTH_PROVIDERS,
  RATE_LIMIT_DEFAULTS,
  registerSchema,
  resetPasswordSchema,
  type OAuthProviderName,
} from '@careerpilot/shared';
import { Router, type Request, type Response } from 'express';
import { AppError } from '../../middleware/app-error.js';
import { createRequireAuth } from '../../middleware/auth.middleware.js';
import { createRateLimiter } from '../../middleware/rate-limit.middleware.js';
import type { AuthService } from './auth.service.js';
import type { TokenService } from './token.service.js';

export const REFRESH_COOKIE_NAME = 'careerpilot_refresh_token';
export const OAUTH_STATE_COOKIE_NAME = 'careerpilot_oauth_state';
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

function parseOAuthProviderParam(
  raw: string | string[] | undefined,
): OAuthProviderName {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (
    typeof value === 'string' &&
    (OAUTH_PROVIDERS as readonly string[]).includes(value)
  ) {
    return value as OAuthProviderName;
  }
  throw AppError.badRequest(
    ERROR_CODES.AUTH_OAUTH_PROVIDER_UNSUPPORTED,
    `Unsupported OAuth provider "${value ?? ''}"`,
  );
}

function safeStateEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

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
  readonly appBaseUrl: string;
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

  router.post(
    '/forgot-password',
    authRateLimiter,
    async (req: Request, res: Response, next) => {
      try {
        const dto = forgotPasswordSchema.parse(req.body);
        await options.authService.requestPasswordReset(dto, req.locale);
        res.status(200).json({ data: { accepted: true } });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/reset-password',
    authRateLimiter,
    async (req: Request, res: Response, next) => {
      try {
        const dto = resetPasswordSchema.parse(req.body);
        await options.authService.resetPassword(dto);
        clearRefreshCookie(res);
        res.status(200).json({ data: { reset: true } });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get('/me', requireAuth, async (req: Request, res: Response, next) => {
    try {
      const user = await options.authService.getCurrentUser(req.userId!);
      res.status(200).json({ data: { user } });
    } catch (error) {
      next(error);
    }
  });

  router.get('/oauth/:provider', authRateLimiter, (req: Request, res: Response, next) => {
    try {
      const provider = parseOAuthProviderParam(req.params.provider);
      const state = randomBytes(24).toString('base64url');
      const authUrl = options.authService.getOAuthAuthorizationUrl(
        provider,
        state,
      );

      res.cookie(OAUTH_STATE_COOKIE_NAME, state, {
        httpOnly: true,
        secure: options.isProduction,
        sameSite: 'lax',
        path: '/api/auth/oauth',
        maxAge: OAUTH_STATE_TTL_MS,
      });
      res.redirect(302, authUrl);
    } catch (error) {
      next(error);
    }
  });

  router.get(
    '/oauth/:provider/callback',
    authRateLimiter,
    async (req: Request, res: Response, next) => {
      try {
        const provider = parseOAuthProviderParam(req.params.provider);
        const queryState =
          typeof req.query.state === 'string' ? req.query.state : '';
        const queryCode =
          typeof req.query.code === 'string' ? req.query.code : '';
        const cookieState =
          readCookie(req.header('cookie'), OAUTH_STATE_COOKIE_NAME) ?? '';

        res.clearCookie(OAUTH_STATE_COOKIE_NAME, {
          httpOnly: true,
          secure: options.isProduction,
          sameSite: 'lax',
          path: '/api/auth/oauth',
        });

        if (
          !queryState ||
          !cookieState ||
          !safeStateEquals(queryState, cookieState)
        ) {
          throw AppError.unauthorized(
            ERROR_CODES.AUTH_OAUTH_STATE_INVALID,
            'Invalid or expired OAuth state',
          );
        }

        if (!queryCode) {
          throw AppError.badRequest(
            ERROR_CODES.VALIDATION_ERROR,
            'Missing OAuth authorization code',
          );
        }

        const session = await options.authService.loginWithOAuth(
          provider,
          queryCode,
        );
        setRefreshCookie(res, session.refreshToken);
        res.redirect(302, `${options.appBaseUrl.replace(/\/+$/, '')}/dashboard`);
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
