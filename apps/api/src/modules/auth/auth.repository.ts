import type { Locale, OAuthProviderName, ThemeMode } from '@careerpilot/shared';
import type { PrismaClient } from '@prisma/client';

export interface AuthUserRecord {
  readonly id: string;
  readonly email: string;
  readonly passwordHash: string | null;
  readonly accountStatus: 'active' | 'suspended' | 'deleted';
  readonly preferredLocale: Locale | null;
  readonly preferredTheme: ThemeMode;
  readonly consentVersion: string | null;
  readonly consentAcceptedAt: Date | null;
  readonly piiRedactionEnabled: boolean;
  readonly fullName: string | null;
}

export interface RefreshTokenRecord {
  readonly id: string;
  readonly userId: string;
  readonly tokenHash: string;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
}

export interface PasswordResetTokenRecord {
  readonly id: string;
  readonly userId: string;
  readonly tokenHash: string;
  readonly expiresAt: Date;
  readonly usedAt: Date | null;
}

export interface IAuthRepository {
  findUserByEmail(email: string): Promise<AuthUserRecord | null>;
  findUserById(userId: string): Promise<AuthUserRecord | null>;
  createUserWithProfile(input: {
    readonly email: string;
    readonly passwordHash: string;
    readonly fullName: string;
    readonly consentVersion: string;
    readonly consentAcceptedAt: Date;
  }): Promise<AuthUserRecord>;
  createRefreshToken(input: {
    readonly userId: string;
    readonly tokenHash: string;
    readonly expiresAt: Date;
  }): Promise<void>;
  findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  revokeRefreshToken(id: string): Promise<void>;
  revokeAllUserRefreshTokens(userId: string): Promise<void>;
  findUserByOAuthAccount(
    provider: OAuthProviderName,
    providerAccountId: string,
  ): Promise<AuthUserRecord | null>;
  linkOAuthAccount(input: {
    readonly userId: string;
    readonly provider: OAuthProviderName;
    readonly providerAccountId: string;
    readonly email: string;
  }): Promise<void>;
  createOAuthUserWithProfile(input: {
    readonly email: string;
    readonly fullName: string;
    readonly provider: OAuthProviderName;
    readonly providerAccountId: string;
  }): Promise<AuthUserRecord>;
  createPasswordResetToken(input: {
    readonly userId: string;
    readonly tokenHash: string;
    readonly expiresAt: Date;
  }): Promise<void>;
  findPasswordResetTokenByHash(
    tokenHash: string,
  ): Promise<PasswordResetTokenRecord | null>;
  markPasswordResetTokenUsed(id: string): Promise<void>;
  updateUserPasswordHash(userId: string, passwordHash: string): Promise<void>;
}

const USER_SELECT = {
  id: true,
  email: true,
  passwordHash: true,
  accountStatus: true,
  preferredLocale: true,
  preferredTheme: true,
  consentVersion: true,
  consentAcceptedAt: true,
  piiRedactionEnabled: true,
  profile: { select: { fullName: true } },
} as const;

function mapUser(
  row: {
    id: string;
    email: string;
    passwordHash: string | null;
    accountStatus: 'active' | 'suspended' | 'deleted';
    preferredLocale: Locale | null;
    preferredTheme: ThemeMode;
    consentVersion: string | null;
    consentAcceptedAt: Date | null;
    piiRedactionEnabled: boolean;
    profile: { fullName: string } | null;
  } | null,
): AuthUserRecord | null {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    accountStatus: row.accountStatus,
    preferredLocale: row.preferredLocale,
    preferredTheme: row.preferredTheme,
    consentVersion: row.consentVersion,
    consentAcceptedAt: row.consentAcceptedAt,
    piiRedactionEnabled: row.piiRedactionEnabled,
    fullName: row.profile?.fullName ?? null,
  };
}

export class PrismaAuthRepository implements IAuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    const row = await this.prisma.user.findUnique({
      where: { email },
      select: USER_SELECT,
    });
    return mapUser(row);
  }

  async findUserById(userId: string): Promise<AuthUserRecord | null> {
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_SELECT,
    });
    return mapUser(row);
  }

  async createUserWithProfile(input: {
    readonly email: string;
    readonly passwordHash: string;
    readonly fullName: string;
    readonly consentVersion: string;
    readonly consentAcceptedAt: Date;
  }): Promise<AuthUserRecord> {
    const row = await this.prisma.user.create({
      data: {
        email: input.email,
        passwordHash: input.passwordHash,
        consentVersion: input.consentVersion,
        consentAcceptedAt: input.consentAcceptedAt,
        profile: {
          create: {
            fullName: input.fullName,
          },
        },
      },
      select: USER_SELECT,
    });
    return mapUser(row)!;
  }

  async createRefreshToken(input: {
    readonly userId: string;
    readonly tokenHash: string;
    readonly expiresAt: Date;
  }): Promise<void> {
    await this.prisma.refreshToken.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      },
    });
  }

  async findRefreshTokenByHash(
    tokenHash: string,
  ): Promise<RefreshTokenRecord | null> {
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        tokenHash: true,
        expiresAt: true,
        revokedAt: true,
      },
    });
  }

  async revokeRefreshToken(id: string): Promise<void> {
    await this.prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserRefreshTokens(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async findUserByOAuthAccount(
    provider: OAuthProviderName,
    providerAccountId: string,
  ): Promise<AuthUserRecord | null> {
    const account = await this.prisma.oAuthAccount.findUnique({
      where: { provider_providerAccountId: { provider, providerAccountId } },
      select: { user: { select: USER_SELECT } },
    });
    return mapUser(account?.user ?? null);
  }

  async linkOAuthAccount(input: {
    readonly userId: string;
    readonly provider: OAuthProviderName;
    readonly providerAccountId: string;
    readonly email: string;
  }): Promise<void> {
    await this.prisma.oAuthAccount.create({
      data: {
        userId: input.userId,
        provider: input.provider,
        providerAccountId: input.providerAccountId,
        email: input.email,
      },
    });
  }

  async createOAuthUserWithProfile(input: {
    readonly email: string;
    readonly fullName: string;
    readonly provider: OAuthProviderName;
    readonly providerAccountId: string;
  }): Promise<AuthUserRecord> {
    const row = await this.prisma.user.create({
      data: {
        email: input.email,
        passwordHash: null,
        consentVersion: 'oauth-v1.0',
        consentAcceptedAt: new Date(),
        profile: { create: { fullName: input.fullName } },
        oauthAccounts: {
          create: {
            provider: input.provider,
            providerAccountId: input.providerAccountId,
            email: input.email,
          },
        },
      },
      select: USER_SELECT,
    });
    return mapUser(row)!;
  }

  async createPasswordResetToken(input: {
    readonly userId: string;
    readonly tokenHash: string;
    readonly expiresAt: Date;
  }): Promise<void> {
    await this.prisma.passwordResetToken.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      },
    });
  }

  async findPasswordResetTokenByHash(
    tokenHash: string,
  ): Promise<PasswordResetTokenRecord | null> {
    return this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        tokenHash: true,
        expiresAt: true,
        usedAt: true,
      },
    });
  }

  async markPasswordResetTokenUsed(id: string): Promise<void> {
    await this.prisma.passwordResetToken.update({
      where: { id },
      data: { usedAt: new Date() },
    });
  }

  async updateUserPasswordHash(
    userId: string,
    passwordHash: string,
  ): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }
}
