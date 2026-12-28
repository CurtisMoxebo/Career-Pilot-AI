import { Router, type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import { buildOpenApiDocument } from './openapi.spec.js';

export interface DocsRouterOptions {
  readonly apiBaseUrl: string;
}

export function createDocsRouter(options: DocsRouterOptions): Router {
  const router = Router();
  const document = buildOpenApiDocument({ apiBaseUrl: options.apiBaseUrl });

  router.get('/openapi.json', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(document);
  });

  router.use(
    '/',
    swaggerUi.serve,
    swaggerUi.setup(document, {
      customSiteTitle: 'CareerPilot AI — OpenAPI Docs',
      swaggerOptions: {
        persistAuthorization: true,
      },
    }),
  );

  return router;
}
