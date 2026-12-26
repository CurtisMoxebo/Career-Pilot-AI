import { ERROR_CODES } from '@careerpilot/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { TokenService } from '../modules/auth/token.service.js';
import { AppError } from './app-error.js';

export function createRequireAuth(tokenService: TokenService): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(
        AppError.unauthorized(
          ERROR_CODES.AUTH_UNAUTHORIZED,
          'Missing Bearer authorization header',
        ),
      );
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(AppError.unauthorized(ERROR_CODES.AUTH_UNAUTHORIZED));
      return;
    }

    try {
      const payload = tokenService.verifyAccessToken(token);
      req.userId = payload.sub;
      next();
    } catch (error) {
      next(error);
    }
  };
}
