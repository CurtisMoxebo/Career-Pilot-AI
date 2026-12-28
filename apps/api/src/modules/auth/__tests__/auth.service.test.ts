import { ERROR_CODES } from '@careerpilot/shared';
import { describe, expect, it, vi } from 'vitest';
import { ScryptPasswordHasher } from '../../../integrations/adapters/scrypt-password-hasher.adapter.js';
import type { ILogger } from '../../../integrations/interfaces/index.js';
import { AppError } from '../../../middleware/app-error.js';
import type {
  AuthUserRecord,
  IAuthRepository,
  RefreshTokenRecord,
} from '../auth.repository.js';
import { AuthService } from '../auth.service.js';
import { TokenService } from '../token.service.js';

function createInMemoryAuthRepo(): IAuthRepository {
  const users = new Map<string, AuthUserRecord>();
  const tokens = new Map<string, RefreshTokenRecord>();
  let nextUserId = 1;
  let nextTokenId = 1;

  return {
    async findUserByEmail(email) {
      for (const user of users.values()) {
        if (user.email === email) return user;
      }
      return null;
    },
    async findUserById(userId) {
      return users.get(userId) ?? null;
    },
    async createUserWithProfile(input) {
      const user: AuthUserRecord = {
        id: `user_${nextUserId++}`,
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
      const rec: RefreshTokenRecord = {
        id: `rt_${nextTokenId++}`,
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        revokedAt: null,
      };
      tokens.set(rec.tokenHash, rec);
    },
    async findRefreshTokenByHash(tokenHash) {
      return tokens.get(tokenHash) ?? null;
    },
    async revokeRefreshToken(id) {
      for (const [hash, rec] of tokens.entries()) {
        if (rec.id === id) {
          tokens.set(hash, { ...rec, revokedAt: new Date() });
        }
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
        id: `user_${nextUserId++}`,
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

describe('AuthService', () => {
  const createDeps = () => {
    const repo = createInMemoryAuthRepo();
    const hasher = new ScryptPasswordHasher();
    const tokens = new TokenService({
      accessSecret: 'super-secret-access-key-1234',
      accessTtl: '15m',
      refreshTtl: '7d',
    });
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const service = new AuthService(repo, hasher, tokens, logger);
    return { repo, service, logger };
  };

  it('registers a user with Law 25 consent and rejects duplicate emails', async () => {
    const { service } = createDeps();
    const session = await service.register({
      email: 'elena@example.org',
      password: 'StrongPassword123!',
      fullName: 'Elena Rostova',
      consentAccepted: true,
      consentVersion: 'v2.4',
    });

    expect(session.user.email).toBe('elena@example.org');
    expect(session.user.preferredTheme).toBe('system');
    expect(session.accessToken).toBeTruthy();
    expect(session.refreshToken).toBeTruthy();

    await expect(
      service.register({
        email: 'elena@example.org',
        password: 'StrongPassword123!',
        fullName: 'Elena Duplicate',
        consentAccepted: true,
        consentVersion: 'v2.4',
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.AUTH_EMAIL_ALREADY_EXISTS,
    });
  });

  it('authenticates valid credentials and rejects invalid passwords', async () => {
    const { service } = createDeps();
    await service.register({
      email: 'maya@example.org',
      password: 'Password1234!',
      fullName: 'Maya Tremblay',
      consentAccepted: true,
      consentVersion: 'v1.0',
    });

    const loginSession = await service.login({
      email: 'maya@example.org',
      password: 'Password1234!',
    });
    expect(loginSession.user.fullName).toBe('Maya Tremblay');

    await expect(
      service.login({
        email: 'maya@example.org',
        password: 'WrongPassword!',
      }),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: ERROR_CODES.AUTH_INVALID_CREDENTIALS,
    });
  });

  it('rotates refresh tokens and revokes all user sessions on reuse detection', async () => {
    const { service, logger } = createDeps();
    const initial = await service.register({
      email: 'david@example.org',
      password: 'Password1234!',
      fullName: 'David Okafor',
      consentAccepted: true,
      consentVersion: 'v1.0',
    });

    const rotated = await service.refresh(initial.refreshToken);
    expect(rotated.refreshToken).not.toBe(initial.refreshToken);

    // Reusing the already-rotated initial refresh token must fail AND revoke the newer rotated token
    await expect(service.refresh(initial.refreshToken)).rejects.toBeInstanceOf(
      AppError,
    );
    expect(logger.warn).toHaveBeenCalledWith(
      'Refresh token reuse detected; revoked all sessions',
      expect.objectContaining({ userId: initial.user.id }),
    );

    await expect(service.refresh(rotated.refreshToken)).rejects.toMatchObject({
      statusCode: 401,
      code: ERROR_CODES.AUTH_REFRESH_INVALID,
    });
  });

  it('revokes session on logout and returns current user profile', async () => {
    const { service } = createDeps();
    const session = await service.register({
      email: 'curtis@example.org',
      password: 'Password1234!',
      fullName: 'Curtis',
      consentAccepted: true,
      consentVersion: 'v1.0',
    });

    const me = await service.getCurrentUser(session.user.id);
    expect(me.email).toBe('curtis@example.org');

    await service.logout(session.refreshToken);
    await expect(service.refresh(session.refreshToken)).rejects.toMatchObject({
      statusCode: 401,
      code: ERROR_CODES.AUTH_REFRESH_INVALID,
    });
  });
});
