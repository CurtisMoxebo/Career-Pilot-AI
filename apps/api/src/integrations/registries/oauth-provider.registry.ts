import { ERROR_CODES, type OAuthProviderName } from '@careerpilot/shared';
import type { IOAuthProvider } from '../interfaces/index.js';

export class OAuthProviderRegistry {
  private readonly providers = new Map<OAuthProviderName, IOAuthProvider>();

  register(provider: IOAuthProvider): void {
    this.providers.set(provider.providerName, provider);
  }

  has(providerName: OAuthProviderName): boolean {
    return this.providers.has(providerName);
  }

  get(providerName: OAuthProviderName): IOAuthProvider {
    const provider = this.providers.get(providerName);
    if (!provider) {
      throw new Error(
        `${ERROR_CODES.AUTH_OAUTH_PROVIDER_UNSUPPORTED}: OAuth provider "${providerName}" is not configured`,
      );
    }
    return provider;
  }

  listConfigured(): readonly OAuthProviderName[] {
    return Array.from(this.providers.keys());
  }
}
