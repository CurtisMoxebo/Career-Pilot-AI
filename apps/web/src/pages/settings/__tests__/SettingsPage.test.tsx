import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, type AuthUser } from '../../../providers/auth-provider.js';
import { I18nProvider } from '../../../providers/i18n-provider.js';
import { ThemeProvider } from '../../../providers/theme-provider.js';
import { SettingsPage } from '../SettingsPage.js';

const MOCK_USER: AuthUser = {
  id: 'usr_1',
  email: 'elena@example.org',
  fullName: 'Elena Rostova',
  preferredLocale: 'en',
  preferredTheme: 'light',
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

describe('SettingsPage (US-2.5)', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('persists theme/locale/PII preferences, changes password, exports data, and deletes account with confirmation', async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/account/settings')) {
        return makeJsonResponse({
          data: {
            id: 'usr_1',
            email: 'elena@example.org',
            hasPassword: true,
            preferredLocale: 'en',
            preferredTheme: 'light',
            consentVersion: 'v1.0',
            consentAcceptedAt: '2026-12-20T00:00:00.000Z',
            piiRedactionEnabled: true,
            connectedAccounts: [
              {
                provider: 'google',
                email: 'elena@example.org',
                createdAt: '2026-12-20T00:00:00.000Z',
              },
            ],
          },
        });
      }
      if (url.endsWith('/account/export')) {
        return makeJsonResponse({
          data: { user: { email: 'elena@example.org' } },
        });
      }
      return makeJsonResponse({ data: { ok: true } });
    }) as unknown as typeof fetch;

    render(
      <ThemeProvider initialTheme="light">
        <I18nProvider initialLocale="en">
          <MemoryRouter initialEntries={['/settings']}>
            <AuthProvider
              apiBaseUrl="/api"
              fetchImpl={fetchImpl}
              skipInitialRefresh
              initialUser={MOCK_USER}
              initialAccessToken="tok_valid"
            >
              <Routes>
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/login" element={<div>Login Page</div>} />
              </Routes>
            </AuthProvider>
          </MemoryRouter>
        </I18nProvider>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('oauth-status-google').textContent).toContain(
        'Connected',
      );
    });
    expect(screen.getByText('Elena Rostova')).toBeTruthy();
    expect(screen.getByTestId('oauth-status-github').textContent).toContain(
      'Not connected',
    );

    // Change Theme & Language preferences
    fireEvent.change(screen.getByLabelText('Theme Preference'), {
      target: { value: 'dark' },
    });
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'Preferences saved',
      );
    });

    fireEvent.change(screen.getByLabelText('Interface & AI Output Language'), {
      target: { value: 'fr' },
    });
    await waitFor(() => {
      expect(screen.getByText('Compte, sécurité et préférences')).toBeTruthy();
    });

    // Switch back to English for remaining assertions
    fireEvent.change(
      screen.getByLabelText('Langue de l’interface et de l’IA'),
      { target: { value: 'en' } },
    );

    // Open Change Password modal, test mismatch, then succeed
    fireEvent.click(screen.getByRole('button', { name: 'Change Password' }));
    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'CurrentPass123!' },
    });
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'BrandNewPass123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'DifferentPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    expect(screen.getByRole('alert').textContent).toContain('do not match');

    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'BrandNewPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'Password updated successfully',
      );
    });

    // Toggle PII redaction
    fireEvent.click(screen.getByLabelText('AI Resume & Match Processing'));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'Preferences saved',
      );
    });

    // Export data
    fireEvent.click(screen.getByRole('button', { name: 'Export Data' }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'Account data export downloaded',
      );
    });

    // Open Delete Account modal, confirm DELETE, and verify redirect to /login
    fireEvent.click(screen.getByRole('button', { name: 'Delete Account' }));
    fireEvent.change(screen.getByLabelText('Confirmation'), {
      target: { value: 'DELETE' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Permanently Delete Account' }),
    );

    await waitFor(() => {
      expect(screen.getByText('Login Page')).toBeTruthy();
    });
  });

  it('disables password change for OAuth-only users without a local password', async () => {
    const fetchImpl = vi.fn(async () =>
      makeJsonResponse({
        data: {
          id: 'usr_2',
          email: 'oauth@example.org',
          hasPassword: false,
          preferredLocale: 'en',
          preferredTheme: 'dark',
          consentVersion: 'oauth-v1.0',
          consentAcceptedAt: '2026-12-20T00:00:00.000Z',
          piiRedactionEnabled: true,
          connectedAccounts: [
            {
              provider: 'github',
              email: 'oauth@example.org',
              createdAt: '2026-12-20T00:00:00.000Z',
            },
          ],
        },
      }),
    ) as unknown as typeof fetch;

    render(
      <ThemeProvider initialTheme="dark">
        <I18nProvider initialLocale="en">
          <MemoryRouter initialEntries={['/settings']}>
            <AuthProvider
              apiBaseUrl="/api"
              fetchImpl={fetchImpl}
              skipInitialRefresh
              initialUser={{ ...MOCK_USER, email: 'oauth@example.org' }}
              initialAccessToken="tok_valid"
            >
              <SettingsPage />
            </AuthProvider>
          </MemoryRouter>
        </I18nProvider>
      </ThemeProvider>,
    );

    await waitFor(() => {
      const btn = screen.getByRole('button', {
        name: 'Managed by OAuth provider',
      }) as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });
  });
});
