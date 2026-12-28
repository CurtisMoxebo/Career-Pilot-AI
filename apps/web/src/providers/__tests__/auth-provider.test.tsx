import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AuthProvider,
  ProtectedRoute,
  useAuth,
  type AuthUser,
} from '../auth-provider.js';
import { I18nProvider } from '../i18n-provider.js';
import { ThemeProvider } from '../theme-provider.js';

const MOCK_USER: AuthUser = {
  id: 'usr_1',
  email: 'alex@example.com',
  fullName: 'Alex Rivera',
  preferredLocale: 'en',
  preferredTheme: 'dark',
  piiRedactionEnabled: true,
  consentVersion: 'v1.0',
};

function makeJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function AuthConsumer() {
  const { user, isAuthenticated, login, logout, getOAuthUrl } = useAuth();
  return (
    <div>
      <span data-testid="auth-state">
        {isAuthenticated ? `authenticated:${user?.email}` : 'guest'}
      </span>
      <span data-testid="google-url">{getOAuthUrl('google')}</span>
      <button
        type="button"
        onClick={() =>
          void login({
            email: 'alex@example.com',
            password: 'StrongPassword123!',
          })
        }
      >
        Do Login
      </button>
      <button type="button" onClick={() => void logout()}>
        Do Logout
      </button>
    </div>
  );
}

describe('AuthProvider and ProtectedRoute', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('restores session transparently on mount via /api/auth/refresh and supports logout', async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/api/auth/refresh')) {
        return makeJsonResponse({
          data: { accessToken: 'tok_refreshed', user: MOCK_USER },
        });
      }
      return makeJsonResponse({ data: { loggedOut: true } });
    }) as unknown as typeof fetch;

    render(
      <ThemeProvider>
        <I18nProvider initialLocale="en">
          <MemoryRouter initialEntries={['/dashboard']}>
            <AuthProvider
              apiBaseUrl="http://localhost:4000"
              fetchImpl={fetchImpl}
            >
              <Routes>
                <Route path="/login" element={<div>Login Screen</div>} />
                <Route element={<ProtectedRoute />}>
                  <Route path="/dashboard" element={<AuthConsumer />} />
                </Route>
              </Routes>
            </AuthProvider>
          </MemoryRouter>
        </I18nProvider>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state').textContent).toBe(
        'authenticated:alex@example.com',
      );
    });
    expect(screen.getByTestId('google-url').textContent).toBe(
      'http://localhost:4000/api/auth/oauth/google',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Do Logout' }));

    await waitFor(() => {
      expect(screen.getByText('Login Screen')).toBeTruthy();
    });
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    const fetchImpl = vi.fn(async () =>
      makeJsonResponse(
        {
          error: {
            code: 'AUTH_REFRESH_INVALID',
            message: 'Missing refresh cookie',
          },
        },
        401,
      ),
    ) as unknown as typeof fetch;

    render(
      <ThemeProvider>
        <I18nProvider initialLocale="en">
          <MemoryRouter initialEntries={['/settings']}>
            <AuthProvider
              apiBaseUrl="http://localhost:4000"
              fetchImpl={fetchImpl}
            >
              <Routes>
                <Route
                  path="/login"
                  element={<div>Login Redirect Target</div>}
                />
                <Route element={<ProtectedRoute />}>
                  <Route
                    path="/settings"
                    element={<div>Private Settings</div>}
                  />
                </Route>
              </Routes>
            </AuthProvider>
          </MemoryRouter>
        </I18nProvider>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Login Redirect Target')).toBeTruthy();
    });
  });
});
