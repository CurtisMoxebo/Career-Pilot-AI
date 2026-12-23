import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@careerpilot/shared';
import type {
  IJobSource,
  IOAuthProvider,
  IResumeParser,
} from '../../interfaces/index.js';
import {
  JobSourceRegistry,
  OAuthProviderRegistry,
  ResumeParserRegistry,
} from '../index.js';

describe('pluggable registries', () => {
  it('dispatches resume extraction to the matching parser and throws on unsupported MIME types', async () => {
    const registry = new ResumeParserRegistry();
    const txtParser: IResumeParser = {
      parserName: 'txt',
      supports: (mime) => mime === 'text/plain',
      extractText: async (buf) => buf.toString('utf8').trim(),
    };

    registry.register(txtParser);
    expect(registry.supports('text/plain')).toBe(true);
    expect(registry.supports('application/pdf')).toBe(false);
    expect(registry.listParsers()).toEqual(['txt']);

    const extracted = await registry.extract(
      Buffer.from('  Senior Engineer  '),
      'text/plain',
    );
    expect(extracted).toBe('Senior Engineer');

    await expect(
      registry.extract(Buffer.from('pdf'), 'application/pdf'),
    ).rejects.toThrow(ERROR_CODES.RESUME_INVALID_FILE_TYPE);
  });

  it('registers, retrieves, and lists job sources', () => {
    const registry = new JobSourceRegistry();
    const curatedSource: IJobSource = {
      sourceName: 'curated',
      fetchJobs: async () => [],
    };

    registry.register(curatedSource);
    expect(registry.get('curated')).toBe(curatedSource);
    expect(registry.get('unknown')).toBeUndefined();
    expect(registry.listAll()).toHaveLength(1);
  });

  it('registers OAuth providers and rejects unconfigured providers cleanly', () => {
    const registry = new OAuthProviderRegistry();
    const googleProvider: IOAuthProvider = {
      providerName: 'google',
      getAuthorizationUrl: (state) => `https://accounts.google.com?state=${state}`,
      exchangeCodeForProfile: async () => ({
        provider: 'google',
        providerAccountId: 'g-1',
        email: 'user@example.org',
        fullName: 'Test User',
      }),
    };

    registry.register(googleProvider);
    expect(registry.has('google')).toBe(true);
    expect(registry.has('github')).toBe(false);
    expect(registry.get('google')).toBe(googleProvider);
    expect(registry.listConfigured()).toEqual(['google']);

    expect(() => registry.get('github')).toThrow(
      ERROR_CODES.AUTH_OAUTH_PROVIDER_UNSUPPORTED,
    );
  });
});
