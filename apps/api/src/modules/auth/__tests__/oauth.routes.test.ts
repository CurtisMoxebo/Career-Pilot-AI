import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '@prisma/client';
import { ERROR_CODES } from '@careerpilot/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../app.js';
import { loadConfig } from '../../../config/index.js';
import { createContainer } from '../../../container/create-container.js';
import type { ILogger, IOAuthProvider } from '../../../integrations/interfaces/index.js';
import { OAuthProviderRegistry } from '../../../integrations/registries/index.js';
import type { AuthUserRecord, IAuthRepository } from '../auth.repository.js';
import { OAUTH_STATE_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../auth.routes.js';

const TEST_ENV = {
  DATABASE_URL: 'mysql://user:pass@localhost:3306/careerpilot_test',
  JWT_ACCESS_SECRET: 'super-secret-access-key-1234',
  JWT_REFRESH_SECRET: 'super-secret-refresh-key-5678',
  APP_BASE_URL: 'http://localhost:5173',
  AI_PROVIDER: 'mock',
};

function extractCookieValue(header: string | null, name: string): string {
  if (!header) return '';
  const match = new RegExp(`${name}=([^;]+)`).exec(header);
  return match?.[1] ?? '';
}

describe('/api/auth/oauth HTTP routes', () => {
  let closeServer: (() => Promise<void>) | undefined;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = undefined;
    }
  });

  async function startOAuthServer() {
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const prisma = {
      $queryRaw: vi.fn(async () => [{ '1': 1 }]),
    } as unknown as PrismaClient;

    const users = new Map<string, AuthUserRecord>();
    const repo: IAuthRepository = {
      async findUserByEmail(email) {
        for (const u of users.values()) if (u.email === email) return u;
        return null;
      },
      async findUserById(id) {
        return users.get(id) ?? null;
      },
      async createUserWithProfile() {
        throw new Error('unused');
      },
      async createRefreshToken() {},
      async findRefreshTokenByHash() {
        return null;
      },
      async revokeRefreshToken() {},
      async revokeAllUserRefreshTokens() {},
      async findUserByOAuthAccount() {
        return null;
      },
      async linkOAuthAccount() {},
      async createOAuthUserWithProfile(input) {
        const user: AuthUserRecord = {
          id: 'oauth_user_1',
          email: input.email,
          passwordHash: null,
          accountStatus: 'active',
          preferredLocale: null,
          preferredTheme: 'system',
          consentVersion: 'oauth-v1.0',
          consentAcceptedAt: new Date(),
          piiRedactionEnabled: true,
          fullName: input.fullName,
        };
        users.set(user.id, user);
        return user;
      },
      async createPasswordResetToken() {},
      async findPasswordResetTokenByHash() {
        return null;
      },
      async markPasswordResetTokenUsed() {},
      async updateUserPasswordHash() {},
    };

    const registry = new OAuthProviderRegistry();
    const mockGoogle: IOAuthProvider = {
      providerName: 'google',
      getAuthorizationUrl: (state) =>
        `https://accounts.google.com/o/oauth2/v2/auth?state=${state}`,
      exchangeCodeForProfile: async () => ({
        provider: 'google',
        providerAccountId: 'g-999',
        email: 'oauth@example.org',
        fullName: 'OAuth User',
      }),
    };
    registry.register(mockGoogle);

    const container = createContainer(loadConfig(TEST_ENV), {
      prisma,
      logger,
      authRepository: repo,
      oauthProviderRegistry: registry,
    });
    const app = createApp(container);
    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    closeServer = () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    const { port } = server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  it('redirects to provider with CSRF state cookie and completes callback into /dashboard with refresh cookie', async () => {
    const baseUrl = await startOAuthServer();

    const startRes = await fetch(`${baseUrl}/api/auth/oauth/google`, {
      redirect: 'manual',
    });
    expect(startRes.status).toBe(302);
    const location = startRes.headers.get('location') ?? '';
    expect(location).toContain('accounts.google.com/o/oauth2/v2/auth?state=');

    const stateCookie = extractCookieValue(
      startRes.headers.get('set-cookie'),
      OAUTH_STATE_COOKIE_NAME,
    );
    expect(stateCookie.length).toBeGreaterThan(10);

    const callbackRes = await fetch(
      `${baseUrl}/api/auth/oauth/google/callback?code=valid_code&state=${encodeURIComponent(stateCookie)}`,
      {
        redirect: 'manual',
        headers: { Cookie: `${OAUTH_STATE_COOKIE_NAME}=${stateCookie}` },
      },
    );
    expect(callbackRes.status).toBe(302);
    expect(callbackRes.headers.get('location')).toBe(
      'http://localhost:5173/dashboard',
    );
    expect(callbackRes.headers.get('set-cookie')).toContain(
      `${REFRESH_COOKIE_NAME}=`,
    );
  });

  it('rejects callback with mismatched CSRF state and unsupported provider names', async () => {
    const baseUrl = await startOAuthServer();

    const badStateRes = await fetch(
      `${baseUrl}/api/auth/oauth/google/callback?code=abc&state=wrong_state`,
      {
        headers: { Cookie: `${OAUTH_STATE_COOKIE_NAME}=expected_state` },
      },
    );
    expect(badStateRes.status).toBe(401);
    const badStateBody = (await badStateRes.json()) as {
      error: { code: string };
    };
    expect(badStateBody.error.code).toBe(ERROR_CODES.AUTH_OAUTH_STATE_INVALID);

    const unsupportedRes = await fetch(`${baseUrl}/api/auth/oauth/unknown`);
    expect(unsupportedRes.status).toBe(400);
    const unsupportedBody = (await unsupportedRes.json()) as {
      error: { code: string };
    };
    expect(unsupportedBody.error.code).toBe(
      ERROR_CODES.AUTH_OAUTH_PROVIDER_UNSUPPORTED,
    );
  });
});
