import {
  AUTH_LIMITS,
  ERROR_CODES,
  OAUTH_PROVIDERS,
  PAGINATION_DEFAULTS,
  SUPPORTED_LOCALES,
  SUPPORTED_THEMES,
} from '@careerpilot/shared';
import { REFRESH_COOKIE_NAME } from '../auth/auth.routes.js';

export interface OpenApiSpecOptions {
  readonly apiBaseUrl: string;
}

const ERROR_REF = { $ref: '#/components/schemas/ErrorEnvelope' } as const;
const LOCALE_HEADER_REF = {
  $ref: '#/components/parameters/AcceptLanguageHeader',
} as const;
const BEARER_SECURITY = [{ bearerAuth: [] }] as const;

export function buildOpenApiDocument(
  options: OpenApiSpecOptions,
): Record<string, unknown> {
  return {
    openapi: '3.0.3',
    info: {
      title: 'CareerPilot AI REST API',
      version: '1.0.0',
      description:
        'Modular REST API for CareerPilot AI — email/password & pluggable Google/GitHub OAuth 2.0 authentication, Quebec Law 25 privacy controls, explainable matching, and AI-assisted career workflows.',
    },
    servers: [
      {
        url: options.apiBaseUrl.replace(/\/+$/, ''),
        description: 'Configured API server',
      },
    ],
    tags: [
      { name: 'System', description: 'Health checks and runtime status' },
      {
        name: 'Authentication',
        description: 'Email/password auth, rotating refresh cookies, OAuth 2.0, and password reset',
      },
      {
        name: 'Account & Law 25 Privacy',
        description: 'UI preference persistence, password change, data export, and account deletion',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Short-lived HS256 JWT access token returned by login, register, or refresh.',
        },
        refreshCookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: REFRESH_COOKIE_NAME,
          description: 'HttpOnly/SameSite rotating refresh token cookie scoped to /api/auth.',
        },
      },
      parameters: {
        AcceptLanguageHeader: {
          name: 'Accept-Language',
          in: 'header',
          required: false,
          description: 'Preferred response language for localized error messages and emails.',
          schema: {
            type: 'string',
            enum: [...SUPPORTED_LOCALES],
            default: 'en',
          },
        },
        PageQuery: {
          name: 'page',
          in: 'query',
          required: false,
          schema: {
            type: 'integer',
            minimum: 1,
            default: PAGINATION_DEFAULTS.DEFAULT_PAGE,
          },
        },
        LimitQuery: {
          name: 'limit',
          in: 'query',
          required: false,
          schema: {
            type: 'integer',
            minimum: 1,
            maximum: PAGINATION_DEFAULTS.MAX_LIMIT,
            default: PAGINATION_DEFAULTS.DEFAULT_LIMIT,
          },
        },
      },
      schemas: {
        ErrorCode: {
          type: 'string',
          enum: Object.values(ERROR_CODES),
        },
        ErrorEnvelope: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message'],
              properties: {
                code: { $ref: '#/components/schemas/ErrorCode' },
                message: { type: 'string' },
                details: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      field: { type: 'string' },
                      message: { type: 'string' },
                    },
                  },
                },
              },
            },
            requestId: { type: 'string' },
          },
        },
        PaginationMeta: {
          type: 'object',
          required: ['page', 'limit', 'total', 'totalPages'],
          properties: {
            page: { type: 'integer', minimum: 1 },
            limit: {
              type: 'integer',
              minimum: 1,
              maximum: PAGINATION_DEFAULTS.MAX_LIMIT,
            },
            total: { type: 'integer', minimum: 0 },
            totalPages: { type: 'integer', minimum: 0 },
          },
        },
        PublicUser: {
          type: 'object',
          required: [
            'id',
            'email',
            'fullName',
            'preferredLocale',
            'preferredTheme',
            'piiRedactionEnabled',
            'consentVersion',
          ],
          properties: {
            id: { type: 'string' },
            email: { type: 'string', format: 'email' },
            fullName: { type: 'string' },
            preferredLocale: {
              type: 'string',
              enum: [...SUPPORTED_LOCALES],
              nullable: true,
            },
            preferredTheme: { type: 'string', enum: [...SUPPORTED_THEMES] },
            piiRedactionEnabled: { type: 'boolean' },
            consentVersion: { type: 'string', nullable: true },
          },
        },
        AuthSessionResponse: {
          type: 'object',
          required: ['data'],
          properties: {
            data: {
              type: 'object',
              required: ['accessToken', 'user'],
              properties: {
                accessToken: { type: 'string' },
                user: { $ref: '#/components/schemas/PublicUser' },
              },
            },
          },
        },
        RegisterRequest: {
          type: 'object',
          required: ['email', 'password', 'fullName', 'consentAccepted'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: {
              type: 'string',
              minLength: AUTH_LIMITS.PASSWORD_MIN_LENGTH,
              maxLength: AUTH_LIMITS.PASSWORD_MAX_LENGTH,
            },
            fullName: { type: 'string', minLength: 1, maxLength: 120 },
            consentAccepted: { type: 'boolean', enum: [true] },
            consentVersion: { type: 'string', default: 'v1.0' },
          },
        },
        LoginRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 1 },
          },
        },
        ForgotPasswordRequest: {
          type: 'object',
          required: ['email'],
          properties: {
            email: { type: 'string', format: 'email' },
          },
        },
        ResetPasswordRequest: {
          type: 'object',
          required: ['token', 'newPassword'],
          properties: {
            token: { type: 'string', minLength: 1 },
            newPassword: {
              type: 'string',
              minLength: AUTH_LIMITS.PASSWORD_MIN_LENGTH,
              maxLength: AUTH_LIMITS.PASSWORD_MAX_LENGTH,
            },
          },
        },
        UiPreferencesRequest: {
          type: 'object',
          properties: {
            preferredLocale: { type: 'string', enum: [...SUPPORTED_LOCALES] },
            preferredTheme: { type: 'string', enum: [...SUPPORTED_THEMES] },
          },
        },
        PrivacySettingsRequest: {
          type: 'object',
          required: ['piiRedactionEnabled'],
          properties: {
            piiRedactionEnabled: { type: 'boolean' },
          },
        },
        ChangePasswordRequest: {
          type: 'object',
          required: ['currentPassword', 'newPassword'],
          properties: {
            currentPassword: { type: 'string', minLength: 1 },
            newPassword: {
              type: 'string',
              minLength: AUTH_LIMITS.PASSWORD_MIN_LENGTH,
              maxLength: AUTH_LIMITS.PASSWORD_MAX_LENGTH,
            },
          },
        },
        DeleteAccountRequest: {
          type: 'object',
          required: ['confirmation'],
          properties: {
            confirmation: { type: 'string', enum: ['DELETE'] },
          },
        },
        AccountSettingsResponse: {
          type: 'object',
          required: ['data'],
          properties: {
            data: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                email: { type: 'string', format: 'email' },
                hasPassword: { type: 'boolean' },
                preferredLocale: {
                  type: 'string',
                  enum: [...SUPPORTED_LOCALES],
                  nullable: true,
                },
                preferredTheme: { type: 'string', enum: [...SUPPORTED_THEMES] },
                consentVersion: { type: 'string', nullable: true },
                consentAcceptedAt: {
                  type: 'string',
                  format: 'date-time',
                  nullable: true,
                },
                piiRedactionEnabled: { type: 'boolean' },
                connectedAccounts: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      provider: { type: 'string', enum: [...OAUTH_PROVIDERS] },
                      email: { type: 'string', nullable: true },
                      createdAt: { type: 'string', format: 'date-time' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    paths: {
      '/api/health': {
        get: {
          tags: ['System'],
          summary: 'Health check with MariaDB connectivity ping',
          responses: {
            '200': { description: 'Service and database healthy' },
            '503': { description: 'Database degraded' },
          },
        },
      },
      '/api/auth/register': {
        post: {
          tags: ['Authentication'],
          summary: 'Register with email, password, and Quebec Law 25 consent',
          parameters: [LOCALE_HEADER_REF],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RegisterRequest' },
              },
            },
          },
          responses: {
            '201': {
              description: 'Account created and refresh cookie issued',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/AuthSessionResponse' },
                },
              },
            },
            '400': {
              description: 'Validation error',
              content: { 'application/json': { schema: ERROR_REF } },
            },
            '409': {
              description: 'Email already registered',
              content: { 'application/json': { schema: ERROR_REF } },
            },
          },
        },
      },
      '/api/auth/login': {
        post: {
          tags: ['Authentication'],
          summary: 'Authenticate with email and password',
          parameters: [LOCALE_HEADER_REF],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/LoginRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Authenticated session returned',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/AuthSessionResponse' },
                },
              },
            },
            '401': {
              description: 'Invalid credentials',
              content: { 'application/json': { schema: ERROR_REF } },
            },
          },
        },
      },
      '/api/auth/refresh': {
        post: {
          tags: ['Authentication'],
          summary: 'Rotate refresh cookie and issue a fresh JWT access token',
          security: [{ refreshCookieAuth: [] }],
          parameters: [LOCALE_HEADER_REF],
          responses: {
            '200': {
              description: 'Session rotated',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/AuthSessionResponse' },
                },
              },
            },
            '401': {
              description: 'Invalid or reused refresh token',
              content: { 'application/json': { schema: ERROR_REF } },
            },
          },
        },
      },
      '/api/auth/logout': {
        post: {
          tags: ['Authentication'],
          summary: 'Revoke current refresh token and clear cookie',
          responses: { '200': { description: 'Logged out' } },
        },
      },
      '/api/auth/me': {
        get: {
          tags: ['Authentication'],
          summary: 'Get authenticated user profile summary',
          security: BEARER_SECURITY,
          responses: {
            '200': { description: 'Current user returned' },
            '401': {
              description: 'Unauthorized',
              content: { 'application/json': { schema: ERROR_REF } },
            },
          },
        },
      },
      '/api/auth/forgot-password': {
        post: {
          tags: ['Authentication'],
          summary: 'Request a 15-minute single-use password reset link',
          parameters: [LOCALE_HEADER_REF],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ForgotPasswordRequest' },
              },
            },
          },
          responses: { '200': { description: 'Request accepted (no email enumeration)' } },
        },
      },
      '/api/auth/reset-password': {
        post: {
          tags: ['Authentication'],
          summary: 'Complete password reset with single-use token',
          parameters: [LOCALE_HEADER_REF],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ResetPasswordRequest' },
              },
            },
          },
          responses: {
            '200': { description: 'Password updated and refresh sessions revoked' },
            '400': {
              description: 'Invalid or expired reset token',
              content: { 'application/json': { schema: ERROR_REF } },
            },
          },
        },
      },
      '/api/auth/oauth/{provider}': {
        get: {
          tags: ['Authentication'],
          summary: 'Initiate CSRF-protected OAuth 2.0 authorization redirect',
          parameters: [
            {
              name: 'provider',
              in: 'path',
              required: true,
              schema: { type: 'string', enum: [...OAUTH_PROVIDERS] },
            },
          ],
          responses: { '302': { description: 'Redirect to OAuth consent screen' } },
        },
      },
      '/api/auth/oauth/{provider}/callback': {
        get: {
          tags: ['Authentication'],
          summary: 'Complete OAuth 2.0 callback, link/create user, and issue refresh cookie',
          parameters: [
            {
              name: 'provider',
              in: 'path',
              required: true,
              schema: { type: 'string', enum: [...OAUTH_PROVIDERS] },
            },
            { name: 'code', in: 'query', required: true, schema: { type: 'string' } },
            { name: 'state', in: 'query', required: true, schema: { type: 'string' } },
          ],
          responses: {
            '302': { description: 'Redirect to authenticated dashboard' },
            '401': {
              description: 'Invalid OAuth CSRF state',
              content: { 'application/json': { schema: ERROR_REF } },
            },
          },
        },
      },
      '/api/account/settings': {
        get: {
          tags: ['Account & Law 25 Privacy'],
          summary: 'Get user preferences, connected OAuth accounts, and Law 25 consent log',
          security: BEARER_SECURITY,
          responses: {
            '200': {
              description: 'Account settings returned',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/AccountSettingsResponse' },
                },
              },
            },
            '401': {
              description: 'Unauthorized',
              content: { 'application/json': { schema: ERROR_REF } },
            },
          },
        },
      },
      '/api/account/ui-preferences': {
        patch: {
          tags: ['Account & Law 25 Privacy'],
          summary: 'Persist preferredLocale and preferredTheme',
          security: BEARER_SECURITY,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/UiPreferencesRequest' },
              },
            },
          },
          responses: { '200': { description: 'UI preferences updated' } },
        },
      },
      '/api/account/privacy': {
        patch: {
          tags: ['Account & Law 25 Privacy'],
          summary: 'Toggle Law 25 AI PII redaction setting',
          security: BEARER_SECURITY,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PrivacySettingsRequest' },
              },
            },
          },
          responses: { '200': { description: 'Privacy settings updated' } },
        },
      },
      '/api/account/change-password': {
        post: {
          tags: ['Account & Law 25 Privacy'],
          summary: 'Verify current password and update password hash',
          security: BEARER_SECURITY,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ChangePasswordRequest' },
              },
            },
          },
          responses: {
            '200': { description: 'Password updated' },
            '401': {
              description: 'Invalid current password',
              content: { 'application/json': { schema: ERROR_REF } },
            },
          },
        },
      },
      '/api/account/export': {
        get: {
          tags: ['Account & Law 25 Privacy'],
          summary: 'Export all user-owned records as structured JSON (Law 25)',
          security: BEARER_SECURITY,
          responses: { '200': { description: 'Structured JSON data export' } },
        },
      },
      '/api/account': {
        delete: {
          tags: ['Account & Law 25 Privacy'],
          summary: 'Delete user private files and cascade-delete all MariaDB records (Law 25)',
          security: BEARER_SECURITY,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DeleteAccountRequest' },
              },
            },
          },
          responses: {
            '200': { description: 'Account and private files deleted' },
            '400': {
              description: 'Missing DELETE confirmation',
              content: { 'application/json': { schema: ERROR_REF } },
            },
          },
        },
      },
    },
  };
}
