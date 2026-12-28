import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '@prisma/client';
import { ERROR_CODES } from '@careerpilot/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../app.js';
import { loadConfig } from '../../../config/index.js';
import { createContainer } from '../../../container/create-container.js';
import type { ILogger } from '../../../integrations/interfaces/index.js';
import type {
  AuthUserRecord,
  IAuthRepository,
  RefreshTokenRecord,
} from '../auth.repository.js';
import { REFRESH_COOKIE_NAME } from '../auth.routes.js';

const TEST_ENV = {
  DATABASE_URL: 'mysql://user:pass@localhost:3306/careerpilot_test',
  JWT_ACCESS_SECRET: 'super-secret-access-key-1234',
  JWT_REFRESH_SECRET: 'super-secret-refresh-key-5678',
  AI_PROVIDER: 'mock',
};

function createMemoryAuthRepo(): IAuthRepository {
  const users = new Map<string, AuthUserRecord>();
  const tokens = new Map<string, RefreshTokenRecord>();
  let u = 1;
  let t = 1;

  return {
    async findUserByEmail(email) {
      for (const user of users.values()) {
        if (user.email === email) return user;
      }
      return null;
    },
    async findUserById(id) {
      return users.get(id) ?? null;
    },
    async createUserWithProfile(input) {
      const user: AuthUserRecord = {
        id: `usr_${u++}`,
        email: input.email,
        passwordHash: input.passwordHash,
        accountStatus: 'active',
        preferredLocale: 'fr',
        preferredTheme: 'dark',
        consentVersion: input.consentVersion,
        consentAcceptedAt: input.consentAcceptedAt,
        piiRedactionEnabled: true,
        fullName: input.fullName,
      };
      users.set(user.id, user);
      return user;
    },
    async createRefreshToken(input) {
      tokens.set(input.tokenHash, {
        id: `rt_${t++}`,
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        revokedAt: null,
      });
    },
    async findRefreshTokenByHash(hash) {
      return tokens.get(hash) ?? null;
    },
    async revokeRefreshToken(id) {
      for (const [hash, rec] of tokens.entries()) {
        if (rec.id === id) tokens.set(hash, { ...rec, revokedAt: new Date() });
      }
    },
    async revokeAllUserRefreshTokens(userId) {
      for (const [hash, rec] of tokens.entries()) {
        if (rec.userId === userId && rec.revokedAt === null) {
          tokens.set(hash, { ...rec, revokedAt: new Date() });
        }
      }
    },
    async findUserByOAuthAccount() {
      return null;
    },
    async linkOAuthAccount() {},
    async createOAuthUserWithProfile(input) {
      const user: AuthUserRecord = {
        id: `usr_${u++}`,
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
}

function extractRefreshCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = new RegExp(`${REFRESH_COOKIE_NAME}=([^;]+)`).exec(
    setCookieHeader,
  );
  return match?.[0] ?? '';
}

describe('/api/auth HTTP routes', () => {
  let closeServer: (() => Promise<void>) | undefined;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = undefined;
    }
  });

  async function startAuthServer() {
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const prisma = {
      $queryRaw: vi.fn(async () => [{ '1': 1 }]),
    } as unknown as PrismaClient;

    const container = createContainer(loadConfig(TEST_ENV), {
      prisma,
      logger,
      authRepository: createMemoryAuthRepo(),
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

  it('registers, logs in, accesses /me, rotates refresh cookie, and logs out end-to-end', async () => {
    const baseUrl = await startAuthServer();

    // 1. Register
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'elena@example.org',
        password: 'StrongPassword123!',
        fullName: 'Elena Rostova',
        consentAccepted: true,
        consentVersion: 'v2.4',
      }),
    });
    expect(regRes.status).toBe(201);
    const regCookie = regRes.headers.get('set-cookie');
    expect(regCookie).toContain(`${REFRESH_COOKIE_NAME}=`);
    expect(regCookie).toContain('HttpOnly');
    const regBody = (await regRes.json()) as {
      data: { accessToken: string; user: { email: string; preferredLocale: string } };
    };
    expect(regBody.data.user.email).toBe('elena@example.org');

    // 2. Access protected /me with Bearer token
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${regBody.data.accessToken}` },
    });
    expect(meRes.status).toBe(200);

    // 3. Login
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'elena@example.org',
        password: 'StrongPassword123!',
      }),
    });
    expect(loginRes.status).toBe(200);
    const loginCookiePair = extractRefreshCookie(
      loginRes.headers.get('set-cookie'),
    );

    // 4. Refresh rotates cookie
    const refreshRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: loginCookiePair },
    });
    expect(refreshRes.status).toBe(200);
    const rotatedCookiePair = extractRefreshCookie(
      refreshRes.headers.get('set-cookie'),
    );
    expect(rotatedCookiePair).not.toBe(loginCookiePair);

    // 5. Logout clears cookie and revokes session
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: rotatedCookiePair },
    });
    expect(logoutRes.status).toBe(200);

    // 6. Refresh after logout returns 401 AUTH_REFRESH_INVALID
    const postLogoutRefresh = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: rotatedCookiePair },
    });
    expect(postLogoutRefresh.status).toBe(401);
    const errBody = (await postLogoutRefresh.json()) as {
      error: { code: string };
    };
    expect(errBody.error.code).toBe(ERROR_CODES.AUTH_REFRESH_INVALID);
  });

  it('returns 400 VALIDATION_ERROR when Law 25 consent is missing on register', async () => {
    const baseUrl = await startAuthServer();
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'no-consent@example.org',
        password: 'StrongPassword123!',
        fullName: 'No Consent',
        consentAccepted: false,
      }),
    });

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });
});
