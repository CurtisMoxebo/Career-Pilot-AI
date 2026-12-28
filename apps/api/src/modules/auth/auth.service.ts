import { randomBytes } from 'node:crypto';
import {
  AUTH_LIMITS,
  ERROR_CODES,
  type ForgotPasswordDto,
  type Locale,
  type LoginDto,
  type OAuthProviderName,
  type RegisterDto,
  type ResetPasswordDto,
  type ThemeMode,
} from '@careerpilot/shared';
import type {
  IEmailService,
  ILogger,
  IPasswordHasher,
} from '../../integrations/interfaces/index.js';
import type { OAuthProviderRegistry } from '../../integrations/registries/index.js';
import { AppError } from '../../middleware/app-error.js';
import type { AuthUserRecord, IAuthRepository } from './auth.repository.js';
import type { TokenService } from './token.service.js';

export interface PublicAuthUser {
  readonly id: string;
  readonly email: string;
  readonly fullName: string | null;
  readonly preferredLocale: Locale | null;
  readonly preferredTheme: ThemeMode;
  readonly piiRedactionEnabled: boolean;
}

export interface AuthSessionResult {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly user: PublicAuthUser;
}

function toPublicUser(user: AuthUserRecord): PublicAuthUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    preferredLocale: user.preferredLocale,
    preferredTheme: user.preferredTheme,
    piiRedactionEnabled: user.piiRedactionEnabled,
  };
}

export class AuthService {
  constructor(
    private readonly authRepo: IAuthRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: TokenService,
    private readonly logger: ILogger,
    private readonly oauthRegistry?: OAuthProviderRegistry,
    private readonly emailService?: IEmailService,
    private readonly appBaseUrl = 'http://localhost:5173',
  ) {}

  private async issueSession(user: AuthUserRecord): Promise<AuthSessionResult> {
    const accessToken = this.tokenService.signAccessToken(user.id);
    const refresh = this.tokenService.generateRefreshToken();

    await this.authRepo.createRefreshToken({
      userId: user.id,
      tokenHash: refresh.tokenHash,
      expiresAt: refresh.expiresAt,
    });

    return {
      accessToken,
      refreshToken: refresh.rawToken,
      user: toPublicUser(user),
    };
  }

  async register(dto: RegisterDto): Promise<AuthSessionResult> {
    const existing = await this.authRepo.findUserByEmail(dto.email);
    if (existing) {
      throw AppError.conflict(
        ERROR_CODES.AUTH_EMAIL_ALREADY_EXISTS,
        'An account with this email already exists',
      );
    }

    const passwordHash = await this.passwordHasher.hash(dto.password);
    const user = await this.authRepo.createUserWithProfile({
      email: dto.email,
      passwordHash,
      fullName: dto.fullName,
      consentVersion: dto.consentVersion,
      consentAcceptedAt: new Date(),
    });

    this.logger.info('User registered', {
      userId: user.id,
      consentVersion: dto.consentVersion,
    });

    return this.issueSession(user);
  }

  async login(dto: LoginDto): Promise<AuthSessionResult> {
    const user = await this.authRepo.findUserByEmail(dto.email);
    if (!user || !user.passwordHash || user.accountStatus !== 'active') {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_INVALID_CREDENTIALS,
        'Invalid email or password',
      );
    }

    const valid = await this.passwordHasher.verify(
      dto.password,
      user.passwordHash,
    );
    if (!valid) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_INVALID_CREDENTIALS,
        'Invalid email or password',
      );
    }

    this.logger.info('User logged in', { userId: user.id });
    return this.issueSession(user);
  }

  async refresh(rawRefreshToken: string): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_REFRESH_INVALID,
        'Missing refresh token',
      );
    }

    const tokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const stored = await this.authRepo.findRefreshTokenByHash(tokenHash);

    if (!stored) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_REFRESH_INVALID,
        'Invalid refresh token',
      );
    }

    // Reuse detection: if an already-revoked token is presented, revoke all user sessions
    if (stored.revokedAt !== null) {
      await this.authRepo.revokeAllUserRefreshTokens(stored.userId);
      this.logger.warn('Refresh token reuse detected; revoked all sessions', {
        userId: stored.userId,
      });
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_REFRESH_INVALID,
        'Refresh token has been revoked',
      );
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await this.authRepo.revokeRefreshToken(stored.id);
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_REFRESH_INVALID,
        'Refresh token expired',
      );
    }

    const user = await this.authRepo.findUserById(stored.userId);
    if (!user || user.accountStatus !== 'active') {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Account is not active',
      );
    }

    await this.authRepo.revokeRefreshToken(stored.id);
    return this.issueSession(user);
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    const tokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const stored = await this.authRepo.findRefreshTokenByHash(tokenHash);
    if (stored && stored.revokedAt === null) {
      await this.authRepo.revokeRefreshToken(stored.id);
      this.logger.info('User logged out', { userId: stored.userId });
    }
  }

  async getCurrentUser(userId: string): Promise<PublicAuthUser> {
    const user = await this.authRepo.findUserById(userId);
    if (!user || user.accountStatus !== 'active') {
      throw AppError.unauthorized(ERROR_CODES.AUTH_UNAUTHORIZED);
    }
    return toPublicUser(user);
  }

  getOAuthAuthorizationUrl(
    providerName: OAuthProviderName,
    state: string,
  ): string {
    if (!this.oauthRegistry || !this.oauthRegistry.has(providerName)) {
      throw AppError.badRequest(
        ERROR_CODES.AUTH_OAUTH_PROVIDER_UNSUPPORTED,
        `OAuth provider "${providerName}" is not configured`,
      );
    }
    return this.oauthRegistry.get(providerName).getAuthorizationUrl(state);
  }

  async loginWithOAuth(
    providerName: OAuthProviderName,
    code: string,
  ): Promise<AuthSessionResult> {
    if (!this.oauthRegistry || !this.oauthRegistry.has(providerName)) {
      throw AppError.badRequest(
        ERROR_CODES.AUTH_OAUTH_PROVIDER_UNSUPPORTED,
        `OAuth provider "${providerName}" is not configured`,
      );
    }

    const provider = this.oauthRegistry.get(providerName);
    const profile = await provider.exchangeCodeForProfile(code);

    let user = await this.authRepo.findUserByOAuthAccount(
      profile.provider,
      profile.providerAccountId,
    );

    if (!user) {
      const existingByEmail = await this.authRepo.findUserByEmail(profile.email);
      if (existingByEmail) {
        await this.authRepo.linkOAuthAccount({
          userId: existingByEmail.id,
          provider: profile.provider,
          providerAccountId: profile.providerAccountId,
          email: profile.email,
        });
        user = existingByEmail;
        this.logger.info('Linked OAuth account to existing user', {
          userId: user.id,
          provider: profile.provider,
        });
      } else {
        user = await this.authRepo.createOAuthUserWithProfile({
          email: profile.email,
          fullName: profile.fullName,
          provider: profile.provider,
          providerAccountId: profile.providerAccountId,
        });
        this.logger.info('Created new user via OAuth', {
          userId: user.id,
          provider: profile.provider,
        });
      }
    }

    if (user.accountStatus !== 'active') {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Account is not active',
      );
    }

    return this.issueSession(user);
  }

  async requestPasswordReset(
    dto: ForgotPasswordDto,
    locale: Locale,
  ): Promise<{ readonly accepted: true }> {
    const user = await this.authRepo.findUserByEmail(dto.email);
    if (!user || user.accountStatus !== 'active') {
      return { accepted: true };
    }

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = this.tokenService.hashRefreshToken(rawToken);
    const ttlMinutes = AUTH_LIMITS.PASSWORD_RESET_TOKEN_TTL_MINUTES;
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    await this.authRepo.createPasswordResetToken({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    const resetUrl = `${this.appBaseUrl.replace(/\/+$/, '')}/reset-password?token=${encodeURIComponent(rawToken)}`;
    await this.emailService?.sendTemplate({
      to: user.email,
      templateKey: 'password_reset',
      locale: user.preferredLocale ?? locale,
      variables: {
        resetUrl,
        expiresInMinutes: String(ttlMinutes),
      },
    });

    this.logger.info('Password reset link dispatched', { userId: user.id });
    return { accepted: true };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ readonly reset: true }> {
    const tokenHash = this.tokenService.hashRefreshToken(dto.token);
    const record = await this.authRepo.findPasswordResetTokenByHash(tokenHash);

    if (
      !record ||
      record.usedAt !== null ||
      record.expiresAt.getTime() <= Date.now()
    ) {
      throw AppError.badRequest(
        ERROR_CODES.AUTH_RESET_TOKEN_INVALID,
        'Password reset token is invalid or expired',
      );
    }

    const newHash = await this.passwordHasher.hash(dto.newPassword);
    await this.authRepo.updateUserPasswordHash(record.userId, newHash);
    await this.authRepo.markPasswordResetTokenUsed(record.id);
    await this.authRepo.revokeAllUserRefreshTokens(record.userId);

    this.logger.info('Password reset completed and active sessions revoked', {
      userId: record.userId,
    });
    return { reset: true };
  }
}
