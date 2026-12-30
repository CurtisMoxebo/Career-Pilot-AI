import express, { type Express } from 'express';
import type { AppContainer } from './container/create-container.js';
import {
  createErrorHandler,
  notFoundHandler,
} from './middleware/error-handler.middleware.js';
import { createRequestContextMiddleware } from './middleware/request-context.middleware.js';
import { createAccountRouter } from './modules/account/account.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createDocsRouter } from './modules/docs/docs.routes.js';
import { createProfileRouter } from './modules/profile/profile.routes.js';

export function createApp(container: AppContainer): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use(
    createRequestContextMiddleware(
      container.logger,
      container.config.i18n.defaultLocale,
    ),
  );

  app.get('/api/health', async (_req, res) => {
    try {
      await container.prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        data: {
          status: 'ok',
          database: 'connected',
          env: container.config.nodeEnv,
          aiProvider: container.aiProvider.providerName,
        },
      });
    } catch (error) {
      container.logger.error('Health check database ping failed', {
        error: error instanceof Error ? error.message : String(error),
      });
      res.status(503).json({
        data: {
          status: 'degraded',
          database: 'disconnected',
          env: container.config.nodeEnv,
        },
      });
    }
  });

  app.use(
    '/api/auth',
    createAuthRouter({
      authService: container.authService,
      tokenService: container.tokenService,
      isProduction: container.config.nodeEnv === 'production',
      appBaseUrl: container.config.appBaseUrl,
    }),
  );

  app.use(
    '/api/account',
    createAccountRouter({
      accountService: container.accountService,
      tokenService: container.tokenService,
      isProduction: container.config.nodeEnv === 'production',
    }),
  );

  app.use(
    '/api/profile',
    createProfileRouter({
      profileService: container.profileService,
      tokenService: container.tokenService,
    }),
  );

  if (container.config.docs.enabled) {
    app.use(
      '/api/docs',
      createDocsRouter({ apiBaseUrl: container.config.apiBaseUrl }),
    );
  }

  app.use(notFoundHandler);
  app.use(createErrorHandler(container.logger));

  return app;
}
