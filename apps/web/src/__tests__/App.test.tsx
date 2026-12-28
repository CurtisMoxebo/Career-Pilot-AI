import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App.js';
import type { AuthUser } from '../providers/auth-provider.js';

const MOCK_USER: AuthUser = {
  id: 'usr_1',
  email: 'alex@example.com',
  fullName: 'Alex Rivera',
  preferredLocale: 'en',
  preferredTheme: 'light',
  piiRedactionEnabled: true,
  consentVersion: 'v1.0',
};

describe('AppRoutes', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('redirects unauthenticated users from private routes to /login', async () => {
    const fetchImpl = vi.fn(
      async () =>
        ({
          ok: false,
          status: 401,
          json: async () => ({
            error: { code: 'AUTH_REFRESH_INVALID', message: 'Unauthorized' },
          }),
        }) as Response,
    ) as unknown as typeof fetch;

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes authProps={{ fetchImpl }} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Welcome back')).toBeTruthy();
    });
  });

  it('renders protected AppShell workspace and navigates across private routes when authenticated', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes
          authProps={{
            skipInitialRefresh: true,
            initialUser: MOCK_USER,
            initialAccessToken: 'tok_valid',
          }}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeTruthy();
    expect(screen.getByTestId('api-base-url').textContent).toBe('/api');

    fireEvent.click(screen.getByRole('button', { name: /Job Discovery/i }));
    expect(screen.getByRole('heading', { name: 'Job Discovery', level: 1 })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Profile & Settings/i }));
    expect(
      screen.getByRole('heading', { name: 'Profile & Settings', level: 1 }),
    ).toBeTruthy();
  });
});
