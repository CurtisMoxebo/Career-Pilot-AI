import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../middleware/app-error.js';
import { GitHubOAuthProvider } from '../github-oauth.adapter.js';
import { GoogleOAuthProvider } from '../google-oauth.adapter.js';

describe('GoogleOAuthProvider and GitHubOAuthProvider', () => {
  it('builds Google authorization URL and exchanges code for normalized profile', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'g-tok' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sub: 'google-sub-123',
            email: 'Elena@Example.ORG',
            name: 'Elena Rostova',
          }),
          { status: 200 },
        ),
      ) as unknown as typeof fetch;

    const google = new GoogleOAuthProvider({
      clientId: 'g-client',
      clientSecret: 'g-secret',
      callbackUrl: 'http://localhost:4000/api/auth/oauth/google/callback',
      fetchImpl: mockFetch,
    });

    const url = google.getAuthorizationUrl('csrf_state_1');
    expect(url).toContain('accounts.google.com/o/oauth2/v2/auth');
    expect(url).toContain('state=csrf_state_1');

    const profile = await google.exchangeCodeForProfile('auth-code-1');
    expect(profile).toEqual({
      provider: 'google',
      providerAccountId: 'google-sub-123',
      email: 'elena@example.org',
      fullName: 'Elena Rostova',
    });
  });

  it('builds GitHub authorization URL and resolves verified primary email when public email is null', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'gh-tok' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 98765, email: null, name: null, login: 'curtis' }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            { email: 'old@example.org', primary: false, verified: true },
            { email: 'Curtis@Example.ORG', primary: true, verified: true },
          ]),
          { status: 200 },
        ),
      ) as unknown as typeof fetch;

    const github = new GitHubOAuthProvider({
      clientId: 'gh-client',
      clientSecret: 'gh-secret',
      callbackUrl: 'http://localhost:4000/api/auth/oauth/github/callback',
      fetchImpl: mockFetch,
    });

    const url = github.getAuthorizationUrl('csrf_state_2');
    expect(url).toContain('github.com/login/oauth/authorize');
    expect(url).toContain('state=csrf_state_2');

    const profile = await github.exchangeCodeForProfile('gh-code');
    expect(profile).toEqual({
      provider: 'github',
      providerAccountId: '98765',
      email: 'curtis@example.org',
      fullName: 'curtis',
    });
  });

  it('throws 401 AppError when OAuth token exchange fails', async () => {
    const failFetch = vi.fn(
      async () => new Response('bad code', { status: 400 }),
    ) as unknown as typeof fetch;

    const google = new GoogleOAuthProvider({
      clientId: 'c',
      clientSecret: 's',
      callbackUrl: 'http://localhost:4000/cb',
      fetchImpl: failFetch,
    });
    const github = new GitHubOAuthProvider({
      clientId: 'c',
      clientSecret: 's',
      callbackUrl: 'http://localhost:4000/cb',
      fetchImpl: failFetch,
    });

    await expect(google.exchangeCodeForProfile('bad')).rejects.toBeInstanceOf(
      AppError,
    );
    await expect(github.exchangeCodeForProfile('bad')).rejects.toBeInstanceOf(
      AppError,
    );
  });
});
