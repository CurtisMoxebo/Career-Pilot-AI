import { ERROR_CODES, type OAuthProviderName } from '@careerpilot/shared';
import { describe, expect, it, vi } from 'vitest';
import { ScryptPasswordHasher } from '../../../integrations/adapters/scrypt-password-hasher.adapter.js';
import type { ILogger, IOAuthProvider } from '../../../integrations/interfaces/index.js';
import { OAuthProviderRegistry } from '../../../integrations/registries/index.js';
import type {
  AuthUserRecord,
  IAuthRepository,
} from '../auth.repository.js';
import { AuthService } from '../auth.service.js';
import { TokenService } from '../token.service.js';

function createOAuthTestRepo() {
  const users = new Map<string, AuthUserRecord>();
  const oauthLinks = new Map<string, string>();
  let nextId = 1;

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
        id: `u_${nextId++}`,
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
    async createRefreshToken() {},
    async findRefreshTokenByHash() {
      return null;
    },
    async revokeRefreshToken() {},
    async revokeAllUserRefreshTokens() {},
    async findUserByOAuthAccount(provider, providerAccountId) {
      const uid = oauthLinks.get(`${provider}:${providerAccountId}`);
      return uid ? (users.get(uid) ?? null) : null;
    },
    async linkOAuthAccount(input) {
      oauthLinks.set(`${input.provider}:${input.providerAccountId}`, input.userId);
    },
    async createOAuthUserWithProfile(input) {
      const user: AuthUserRecord = {
        id: `u_${nextId++}`,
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
      oauthLinks.set(`${input.provider}:${input.providerAccountId}`, user.id);
      return user;
    },
    async createPasswordResetToken() {},
    async findPasswordResetTokenByHash() {
      return null;
    },
    async markPasswordResetTokenUsed() {},
    async updateUserPasswordHash() {},
  };

  return { repo, oauthLinks };
}

describe('AuthService OAuth 2.0 flows', () => {
  function setupService(providers: IOAuthProvider[]) {
    const { repo, oauthLinks } = createOAuthTestRepo();
    const registry = new OAuthProviderRegistry();
    for (const p of providers) registry.register(p);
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
      registry,
    );
    return { service, oauthLinks };
  }

  function makeProvider(
    providerName: OAuthProviderName,
    accountId: string,
    email: string,
  ): IOAuthProvider {
    return {
      providerName,
      getAuthorizationUrl: (state) => `https://${providerName}.test/auth?state=${state}`,
      exchangeCodeForProfile: async () => ({
        provider: providerName,
        providerAccountId: accountId,
        email,
        fullName: 'Elena Rostova',
      }),
    };
  }

  it('creates an OAuth-only user, links a second OAuth provider by email, and signs in returning users', async () => {
    const { service, oauthLinks } = setupService([
      makeProvider('google', 'g-100', 'elena@example.org'),
      makeProvider('github', 'gh-200', 'elena@example.org'),
    ]);

    expect(service.getOAuthAuthorizationUrl('google', 'st1')).toContain(
      'google.test/auth?state=st1',
    );

    // 1. First login via Google -> creates OAuth-only user
    const first = await service.loginWithOAuth('google', 'code-g');
    expect(first.user.email).toBe('elena@example.org');
    expect(oauthLinks.get('google:g-100')).toBe(first.user.id);

    // 2. Second login via GitHub with same email -> links to SAME user
    const linked = await service.loginWithOAuth('github', 'code-gh');
    expect(linked.user.id).toBe(first.user.id);
    expect(oauthLinks.get('github:gh-200')).toBe(first.user.id);

    // 3. Returning Google login -> resolves directly via OAuthAccount
    const returning = await service.loginWithOAuth('google', 'code-g2');
    expect(returning.user.id).toBe(first.user.id);
  });

  it('rejects unconfigured OAuth providers with AUTH_OAUTH_PROVIDER_UNSUPPORTED', async () => {
    const { service } = setupService([]);
    expect(() => service.getOAuthAuthorizationUrl('github', 'st')).toThrow(
      /not configured/,
    );
    await expect(service.loginWithOAuth('google', 'code')).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.AUTH_OAUTH_PROVIDER_UNSUPPORTED,
    });
  });
});
