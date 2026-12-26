import { ERROR_CODES } from '@careerpilot/shared';
import { AppError } from '../../middleware/app-error.js';
import type {
  IOAuthProvider,
  OAuthUserProfile,
} from '../interfaces/index.js';

export interface OAuthClientOptions {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly callbackUrl: string;
  readonly fetchImpl?: typeof fetch;
}

export class GoogleOAuthProvider implements IOAuthProvider {
  readonly providerName = 'google' as const;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: OAuthClientOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  getAuthorizationUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.options.clientId,
      redirect_uri: this.options.callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      access_type: 'offline',
      prompt: 'select_account',
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async exchangeCodeForProfile(code: string): Promise<OAuthUserProfile> {
    const tokenRes = await this.fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.options.clientId,
        client_secret: this.options.clientSecret,
        redirect_uri: this.options.callbackUrl,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Google OAuth token exchange failed',
      );
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Missing Google access token',
      );
    }

    const profileRes = await this.fetchImpl(
      'https://openidconnect.googleapis.com/v1/userinfo',
      {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      },
    );

    if (!profileRes.ok) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Failed to fetch Google user profile',
      );
    }

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      name?: string;
    };
    if (!profile.sub || !profile.email) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Google profile missing required email or subject',
      );
    }

    return {
      provider: 'google',
      providerAccountId: profile.sub,
      email: profile.email.toLowerCase(),
      fullName: profile.name?.trim() || profile.email.split('@')[0] || 'User',
    };
  }
}
