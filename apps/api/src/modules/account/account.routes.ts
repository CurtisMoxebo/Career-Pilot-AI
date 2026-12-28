import {
  changePasswordSchema,
  deleteAccountSchema,
  privacySettingsSchema,
  uiPreferencesSchema,
} from '@careerpilot/shared';
import { Router, type Request, type Response } from 'express';
import { createRequireAuth } from '../../middleware/auth.middleware.js';
import { REFRESH_COOKIE_NAME } from '../auth/auth.routes.js';
import type { TokenService } from '../auth/token.service.js';
import type { AccountService } from './account.service.js';

export interface AccountRouterOptions {
  readonly accountService: AccountService;
  readonly tokenService: TokenService;
  readonly isProduction: boolean;
}

export function createAccountRouter(options: AccountRouterOptions): Router {
  const router = Router();
  const requireAuth = createRequireAuth(options.tokenService);

  router.use(requireAuth);

  router.get('/settings', async (req: Request, res: Response, next) => {
    try {
      const settings = await options.accountService.getSettings(req.userId!);
      res.status(200).json({ data: settings });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/ui-preferences', async (req: Request, res: Response, next) => {
    try {
      const dto = uiPreferencesSchema.parse(req.body);
      const updated = await options.accountService.updateUiPreferences(
        req.userId!,
        dto,
      );
      res.status(200).json({ data: updated });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/privacy', async (req: Request, res: Response, next) => {
    try {
      const dto = privacySettingsSchema.parse(req.body);
      const updated = await options.accountService.updatePrivacySettings(
        req.userId!,
        dto,
      );
      res.status(200).json({ data: updated });
    } catch (error) {
      next(error);
    }
  });

  router.post('/change-password', async (req: Request, res: Response, next) => {
    try {
      const dto = changePasswordSchema.parse(req.body);
      const result = await options.accountService.changePassword(
        req.userId!,
        dto,
      );
      res.status(200).json({ data: result });
    } catch (error) {
      next(error);
    }
  });

  router.get('/export', async (req: Request, res: Response, next) => {
    try {
      const exported = await options.accountService.exportAccountData(
        req.userId!,
      );
      res.status(200).json({ data: exported });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/', async (req: Request, res: Response, next) => {
    try {
      const dto = deleteAccountSchema.parse(req.body);
      const result = await options.accountService.deleteAccount(
        req.userId!,
        dto,
      );
      res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure: options.isProduction,
        sameSite: 'lax',
        path: '/api/auth',
      });
      res.status(200).json({ data: result });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
