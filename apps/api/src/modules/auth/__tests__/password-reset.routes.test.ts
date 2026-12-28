import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '@prisma/client';
import { ERROR_CODES } from '@careerpilot/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../app.js';
import { loadConfig } from '../../../config/index.js';
import { createContainer } from '../../../container/create-container.js';
import type {
  EmailTemplatePayload,
  IEmailService,
  ILogger,
} from '../../../integrations/interfaces/index.js';
import type {
  AuthUserRecord,
  IAuthRepository,
  PasswordResetTokenRecord,
  RefreshTokenRecord,
} from '../auth.repository.js';
import { REFRESH_COOKIE_NAME } from '../auth.routes.js';

const TEST_ENV = {
  DATABASE_URL: 'mysql://user:pass@localhost:3306/careerpilot_test',
  JWT_ACCESS_SECRET: 'super-secret-access-key-1234',
  JWT_REFRESH_SECRET: 'super-secret-refresh-key-5678',
  AI_PROVIDER: 'mock',
  APP_BASE_URL: 'https://careerpilot.local',
};

function createMemoryAuthRepo(): IAuthRepository {
  const users = new Map<string, AuthUserRecord>();
  const refreshTokens = new Map<string, RefreshTokenRecord>();
  const resetTokens = new Map<string, PasswordResetTokenRecord>();
  let u = 1;
  let rt = 1;
  let prt = 1;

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
        preferredLocale: null,
        preferredTheme: 'system',
        consentVersion: input.consentVersion,
        consentAcceptedAt: input.consentAcceptedAt,
        piiRedactionEnabled: true,
        fullName: input.fullName,
      };
      users.set(user.id, user);
      return user;
    },
    async createRefreshToken(input) {
      refreshTokens.set(input.tokenHash, {
        id: `rt_${rt++}`,
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        revokedAt: null,
      });
    },
    async findRefreshTokenByHash(hash) {
      return refreshTokens.get(hash) ?? null;
    },
    async revokeRefreshToken(id) {
      for (const [hash, rec] of refreshTokens.entries()) {
        if (rec.id === id) {
          refreshTokens.set(hash, { ...rec, revokedAt: new Date() });
        }
      }
    },
    async revokeAllUserRefreshTokens(userId) {
      for (const [hash, rec] of refreshTokens.entries()) {
        if (rec.userId === userId && rec.revokedAt === null) {
          refreshTokens.set(hash, { ...rec, revokedAt: new Date() });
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
    async createPasswordResetToken(input) {
      resetTokens.set(input.tokenHash, {
        id: `prt_${prt++}`,
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        usedAt: null,
      });
    },
    async findPasswordResetTokenByHash(hash) {
      return resetTokens.get(hash) ?? null;
    },
    async markPasswordResetTokenUsed(id) {
      for (const [hash, rec] of resetTokens.entries()) {
        if (rec.id === id) {
          resetTokens.set(hash, { ...rec, usedAt: new Date() });
        }
      }
    },
    async updateUserPasswordHash(userId, passwordHash) {
      const existing = users.get(userId);
      if (existing) {
        users.set(userId, { ...existing, passwordHash });
      }
    },
  };
}

function extractRefreshCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = new RegExp(`${REFRESH_COOKIE_NAME}=([^;]+)`).exec(
    setCookieHeader,
  );
  return match?.[0] ?? '';
}

describe('/api/auth password reset HTTP routes', () => {
  let closeServer: (() => Promise<void>) | undefined;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = undefined;
    }
  });

  async function startServer() {
    const sentEmails: EmailTemplatePayload[] = [];
    const emailService: IEmailService = {
      providerName: 'test-email',
      async sendTemplate(payload) {
        sentEmails.push(payload);
      },
    };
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
      emailService,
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
    return { baseUrl: `http://127.0.0.1:${port}`, sentEmails };
  }

  it('dispatches a localized reset email, resets the password, revokes sessions, and blocks token reuse', async () => {
    const { baseUrl, sentEmails } = await startServer();

    // 1. Register user
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sophie@example.org',
        password: 'OldPassword123!',
        fullName: 'Sophie Laurent',
        consentAccepted: true,
      }),
    });
    expect(regRes.status).toBe(201);
    const initialRefreshCookie = extractRefreshCookie(
      regRes.headers.get('set-cookie'),
    );

    // 2. Unknown email still returns 200 without dispatching email
    const unknownRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept-Language': 'fr-CA,fr;q=0.9',
      },
      body: JSON.stringify({ email: 'nobody@example.org' }),
    });
    expect(unknownRes.status).toBe(200);
    expect(sentEmails).toHaveLength(0);

    // 3. Known email dispatches French password_reset email
    const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept-Language': 'fr-CA,fr;q=0.9',
      },
      body: JSON.stringify({ email: 'sophie@example.org' }),
    });
    expect(forgotRes.status).toBe(200);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.locale).toBe('fr');
    expect(sentEmails[0]?.templateKey).toBe('password_reset');

    const resetUrl = new URL(String(sentEmails[0]?.variables.resetUrl));
    const rawToken = resetUrl.searchParams.get('token') ?? '';
    expect(rawToken.length).toBeGreaterThan(20);

    // 4. Reset password with single-use token
    const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: rawToken,
        newPassword: 'BrandNewPassword999!',
      }),
    });
    expect(resetRes.status).toBe(200);

    // 5. Old password rejected, new password accepted
    const oldLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sophie@example.org',
        password: 'OldPassword123!',
      }),
    });
    expect(oldLoginRes.status).toBe(401);

    const newLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sophie@example.org',
        password: 'BrandNewPassword999!',
      }),
    });
    expect(newLoginRes.status).toBe(200);

    // 6. Existing refresh session was revoked
    const oldRefreshRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: initialRefreshCookie },
    });
    expect(oldRefreshRes.status).toBe(401);
    const refreshErr = (await oldRefreshRes.json()) as {
      error: { code: string };
    };
    expect(refreshErr.error.code).toBe(ERROR_CODES.AUTH_REFRESH_INVALID);

    // 7. Reusing the same reset token fails with 400 AUTH_RESET_TOKEN_INVALID
    const reuseRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: rawToken,
        newPassword: 'AnotherPassword888!',
      }),
    });
    expect(reuseRes.status).toBe(400);
    const reuseErr = (await reuseRes.json()) as { error: { code: string } };
    expect(reuseErr.error.code).toBe(ERROR_CODES.AUTH_RESET_TOKEN_INVALID);
  });

  it('returns 400 VALIDATION_ERROR for malformed forgot-password and reset-password payloads', async () => {
    const { baseUrl } = await startServer();

    const badForgot = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' }),
    });
    expect(badForgot.status).toBe(400);
    const badForgotBody = (await badForgot.json()) as {
      error: { code: string };
    };
    expect(badForgotBody.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const badReset = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: '', newPassword: 'short' }),
    });
    expect(badReset.status).toBe(400);
    const badResetBody = (await badReset.json()) as {
      error: { code: string };
    };
    expect(badResetBody.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });
});
