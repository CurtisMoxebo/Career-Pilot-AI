import { ERROR_CODES } from '@careerpilot/shared';
import { AppError } from '../../middleware/app-error.js';
import type {
  IOAuthProvider,
  OAuthUserProfile,
} from '../interfaces/index.js';
import type { OAuthClientOptions } from './google-oauth.adapter.js';

export class GitHubOAuthProvider implements IOAuthProvider {
  readonly providerName = 'github' as const;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: OAuthClientOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  getAuthorizationUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.options.clientId,
      redirect_uri: this.options.callbackUrl,
      scope: 'read:user user:email',
      state,
    });
    return `https://github.com/login/oauth/authorize?${params.toString()}`;
  }

  async exchangeCodeForProfile(code: string): Promise<OAuthUserProfile> {
    const tokenRes = await this.fetchImpl(
      'https://github.com/login/oauth/access_token',
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: this.options.clientId,
          client_secret: this.options.clientSecret,
          code,
          redirect_uri: this.options.callbackUrl,
        }),
      },
    );

    if (!tokenRes.ok) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'GitHub OAuth token exchange failed',
      );
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Missing GitHub access token',
      );
    }

    const authHeaders = {
      Authorization: `Bearer ${tokenJson.access_token}`,
      Accept: 'application/vnd.github+json',
    };

    const userRes = await this.fetchImpl('https://api.github.com/user', {
      headers: authHeaders,
    });
    if (!userRes.ok) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Failed to fetch GitHub user profile',
      );
    }

    const user = (await userRes.json()) as {
      id?: number | string;
      email?: string | null;
      name?: string | null;
      login?: string;
    };

    let email = user.email?.trim() || '';
    if (!email) {
      const emailsRes = await this.fetchImpl(
        'https://api.github.com/user/emails',
        { headers: authHeaders },
      );
      if (emailsRes.ok) {
        const emails = (await emailsRes.json()) as Array<{
          email: string;
          primary: boolean;
          verified: boolean;
        }>;
        const primaryVerified =
          emails.find((e) => e.primary && e.verified) ??
          emails.find((e) => e.verified);
        email = primaryVerified?.email ?? '';
      }
    }

    if (!user.id || !email) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'GitHub profile missing required id or verified email',
      );
    }

    return {
      provider: 'github',
      providerAccountId: String(user.id),
      email: email.toLowerCase(),
      fullName: user.name?.trim() || user.login || email.split('@')[0] || 'User',
    };
  }
}
