import { ERROR_CODES, OAUTH_PROVIDERS } from '@careerpilot/shared';
import { describe, expect, it } from 'vitest';
import { buildOpenApiDocument } from '../openapi.spec.js';

describe('buildOpenApiDocument', () => {
  it('generates an OpenAPI 3.0.3 spec aligned with shared error codes, auth schemes, pagination, and routes', () => {
    const doc = buildOpenApiDocument({ apiBaseUrl: 'http://localhost:4000/' }) as {
      openapi: string;
      servers: Array<{ url: string }>;
      components: {
        securitySchemes: Record<string, unknown>;
        schemas: {
          ErrorCode: { enum: string[] };
          PaginationMeta: { required: string[] };
        };
      };
      paths: Record<string, unknown>;
    };

    expect(doc.openapi).toBe('3.0.3');
    expect(doc.servers[0]?.url).toBe('http://localhost:4000');
    expect(doc.components.securitySchemes).toHaveProperty('bearerAuth');
    expect(doc.components.securitySchemes).toHaveProperty('refreshCookieAuth');
    expect(doc.components.schemas.PaginationMeta.required).toEqual([
      'page',
      'limit',
      'total',
      'totalPages',
    ]);

    // Every shared i18n error code is documented
    for (const code of Object.values(ERROR_CODES)) {
      expect(doc.components.schemas.ErrorCode.enum).toContain(code);
    }

    // Core health, auth, OAuth, and Law 25 account routes are documented
    expect(Object.keys(doc.paths)).toEqual(
      expect.arrayContaining([
        '/api/health',
        '/api/auth/register',
        '/api/auth/login',
        '/api/auth/refresh',
        '/api/auth/logout',
        '/api/auth/me',
        '/api/auth/forgot-password',
        '/api/auth/reset-password',
        '/api/auth/oauth/{provider}',
        '/api/auth/oauth/{provider}/callback',
        '/api/account/settings',
        '/api/account/ui-preferences',
        '/api/account/privacy',
        '/api/account/change-password',
        '/api/account/export',
        '/api/account',
        '/api/profile',
        '/api/profile/experiences',
        '/api/profile/experiences/{id}',
        '/api/profile/educations',
        '/api/profile/educations/{id}',
        '/api/profile/skills/catalog',
        '/api/profile/skills',
        '/api/profile/skills/{id}',
        '/api/profile/preferences',
      ]),
    );
    expect(OAUTH_PROVIDERS).toEqual(['google', 'github']);
  });
});
