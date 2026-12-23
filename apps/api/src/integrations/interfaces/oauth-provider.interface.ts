import type { OAuthProviderName } from '@careerpilot/shared';

export interface OAuthUserProfile {
  readonly provider: OAuthProviderName;
  readonly providerAccountId: string;
  readonly email: string;
  readonly fullName: string;
}

export interface IOAuthProvider {
  readonly providerName: OAuthProviderName;
  getAuthorizationUrl(state: string): string;
  exchangeCodeForProfile(code: string): Promise<OAuthUserProfile>;
}
