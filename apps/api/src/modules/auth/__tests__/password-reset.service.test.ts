import { ERROR_CODES } from '@careerpilot/shared';
import { describe, expect, it, vi } from 'vitest';
import { ScryptPasswordHasher } from '../../../integrations/adapters/scrypt-password-hasher.adapter.js';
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
import { AuthService } from '../auth.service.js';
import { TokenService } from '../token.service.js';

function createResetTestRepo() {
  const users = new Map<string, AuthUserRecord>();
  const refreshTokens = new Map<string, RefreshTokenRecord>();
  const resetTokens = new Map<string, PasswordResetTokenRecord>();
  let idCounter = 1;

  const repo: IAuthRepository = {
    async findUserByEmail(email) {
      for (const u of users.values()) if (u.email === email) return u;
      return null;
    },
    async findUserById(id) {
      return users.get(id) ?? null;
    },
    async createUserWithProfile(input) {
      const user: AuthUserRecord = {
        id: `u_${idCounter++}`,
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
        id: `rt_${idCounter++}`,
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
      for (const [h, r] of refreshTokens.entries()) {
        if (r.id === id) refreshTokens.set(h, { ...r, revokedAt: new Date() });
      }
    },
    async revokeAllUserRefreshTokens(userId) {
      for (const [h, r] of refreshTokens.entries()) {
        if (r.userId === userId && r.revokedAt === null) {
          refreshTokens.set(h, { ...r, revokedAt: new Date() });
        }
      }
    },
    async findUserByOAuthAccount() {
      return null;
    },
    async linkOAuthAccount() {},
    async createOAuthUserWithProfile() {
      throw new Error('unused');
    },
    async createPasswordResetToken(input) {
      resetTokens.set(input.tokenHash, {
        id: `prt_${idCounter++}`,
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
      for (const [h, r] of resetTokens.entries()) {
        if (r.id === id) resetTokens.set(h, { ...r, usedAt: new Date() });
      }
    },
    async updateUserPasswordHash(userId, passwordHash) {
      const existing = users.get(userId);
      if (existing) users.set(userId, { ...existing, passwordHash });
    },
  };

  return { repo, resetTokens };
}

describe('AuthService password reset flow', () => {
  function setup() {
    const { repo, resetTokens } = createResetTestRepo();
    const sentEmails: EmailTemplatePayload[] = [];
    const emailService: IEmailService = {
      providerName: 'mock-email',
      sendTemplate: vi.fn(async (payload) => {
        sentEmails.push(payload);
      }),
    };
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const service = new AuthService(
      repo,
      new ScryptPasswordHasher(),
      new TokenService({
        accessSecret: 'super-secret-access-key-1234',
        accessTtl: '15m',
        refreshTtl: '7d',
      }),
      logger,
      undefined,
      emailService,
      'https://careerpilot.local',
    );
    return { service, sentEmails, resetTokens };
  }

  it('returns accepted without dispatching email for unknown addresses (no enumeration)', async () => {
    const { service, sentEmails } = setup();
    const res = await service.requestPasswordReset(
      { email: 'nobody@example.org' },
      'en',
    );
    expect(res).toEqual({ accepted: true });
    expect(sentEmails).toHaveLength(0);
  });

  it('dispatches localized reset email, updates password, revokes refresh sessions, and blocks token reuse', async () => {
    const { service, sentEmails } = setup();
    const session = await service.register({
      email: 'maya@example.org',
      password: 'OldPassword123!',
      fullName: 'Maya Tremblay',
      consentAccepted: true,
      consentVersion: 'v1.0',
    });

    await service.requestPasswordReset({ email: 'maya@example.org' }, 'fr');
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.locale).toBe('fr');
    expect(sentEmails[0]?.templateKey).toBe('password_reset');

    const resetUrl = sentEmails[0]?.variables.resetUrl ?? '';
    const token = new URL(resetUrl).searchParams.get('token') ?? '';
    expect(token.length).toBeGreaterThan(20);

    // Reset password succeeds
    const resetRes = await service.resetPassword({
      token,
      newPassword: 'BrandNewPassword99!',
    });
    expect(resetRes).toEqual({ reset: true });

    // Old refresh token was revoked
    await expect(service.refresh(session.refreshToken)).rejects.toMatchObject({
      statusCode: 401,
      code: ERROR_CODES.AUTH_REFRESH_INVALID,
    });

    // New password works for login
    const loginRes = await service.login({
      email: 'maya@example.org',
      password: 'BrandNewPassword99!',
    });
    expect(loginRes.user.email).toBe('maya@example.org');

    // Single-use token cannot be reused
    await expect(
      service.resetPassword({ token, newPassword: 'AnotherPassword1!' }),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.AUTH_RESET_TOKEN_INVALID,
    });
  });
});
