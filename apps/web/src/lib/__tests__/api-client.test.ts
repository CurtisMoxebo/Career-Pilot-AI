import { ERROR_CODES } from '@careerpilot/shared';
import { describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiClientError } from '../api-client.js';

describe('ApiClient', () => {
  it('attaches Accept-Language and Bearer Authorization headers and unwraps data envelope', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ data: { status: 'ok' } }), { status: 200 }),
    ) as unknown as typeof fetch;

    const client = new ApiClient({
      baseUrl: 'http://localhost:4000/api/',
      getLocale: () => 'fr',
      getAccessToken: () => 'jwt-token-123',
      fetchImpl: mockFetch,
    });

    const data = await client.get<{ status: string }>('/health');
    expect(data).toEqual({ status: 'ok' });

    await client.put('/profile', { fullName: 'Elena' });
    expect(mockFetch).toHaveBeenLastCalledWith(
      'http://localhost:4000/api/profile',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ fullName: 'Elena' }),
      }),
    );

    expect(mockFetch).toHaveBeenCalledWith(
      'http://localhost:4000/api/health',
      expect.objectContaining({
        method: 'GET',
        credentials: 'include',
        headers: expect.objectContaining({
          'Accept-Language': 'fr',
          Authorization: 'Bearer jwt-token-123',
        }),
      }),
    );
  });

  it('serializes JSON POST bodies and throws typed ApiClientError on API failures', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: {
            code: ERROR_CODES.AUTH_INVALID_CREDENTIALS,
            message: 'Invalid login',
          },
          requestId: 'req_err_1',
        }),
        { status: 401 },
      ),
    ) as unknown as typeof fetch;

    const client = new ApiClient({
      baseUrl: '/api',
      getLocale: () => 'en',
      fetchImpl: mockFetch,
    });

    await expect(
      client.post('auth/login', { email: 'a@b.com', password: 'bad' }),
    ).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 401,
      code: ERROR_CODES.AUTH_INVALID_CREDENTIALS,
      requestId: 'req_err_1',
    });
  });

  it('falls back to INTERNAL_SERVER_ERROR when error response is non-JSON', async () => {
    const mockFetch = vi.fn(async () =>
      new Response('Bad Gateway', { status: 502 }),
    ) as unknown as typeof fetch;

    const client = new ApiClient({
      baseUrl: '/api',
      getLocale: () => 'en',
      fetchImpl: mockFetch,
    });

    try {
      await client.get('/health');
      expect.fail('Expected ApiClientError');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiClientError);
      expect((error as ApiClientError).code).toBe(
        ERROR_CODES.INTERNAL_SERVER_ERROR,
      );
      expect((error as ApiClientError).status).toBe(502);
    }
  });
});
