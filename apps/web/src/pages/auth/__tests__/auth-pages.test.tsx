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
import { AuthPage } from '../AuthPage.js';
import { PasswordResetPage } from '../PasswordResetPage.js';

const MOCK_USER: AuthUser = {
  id: 'usr_1',
  email: 'elena.rostova@example.org',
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

function renderAuthRoutes(initialEntry: string, fetchImpl: typeof fetch) {
  return render(
    <ThemeProvider initialTheme="light">
      <I18nProvider initialLocale="en">
        <MemoryRouter initialEntries={[initialEntry]}>
          <AuthProvider
            apiBaseUrl="http://localhost:4000"
            fetchImpl={fetchImpl}
            skipInitialRefresh
          >
            <Routes>
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/register" element={<AuthPage mode="register" />} />
              <Route
                path="/forgot-password"
                element={<PasswordResetPage mode="forgot" />}
              />
              <Route
                path="/reset-password"
                element={<PasswordResetPage mode="reset" />}
              />
              <Route path="/dashboard" element={<div>Dashboard Page</div>} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </I18nProvider>
    </ThemeProvider>,
  );
}

describe('Auth pages (/login, /register, /forgot-password, /reset-password)', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders mockup hero & logo images, toggles password visibility, shows Google/GitHub OAuth links, and requires Law 25 consent on /register', async () => {
    const fetchImpl = vi.fn(async () =>
      makeJsonResponse({
        data: { accessToken: 'tok_reg', user: MOCK_USER },
      }),
    ) as unknown as typeof fetch;

    renderAuthRoutes('/login', fetchImpl);

    // Mockup hero image and logo images are rendered
    expect(
      screen.getByAltText('CareerPilot AI Editorial Workspace').getAttribute('src'),
    ).toBe('/images/auth-hero.png');
    expect(
      screen.getAllByAltText('CareerPilot AI Logo')[0]?.getAttribute('src'),
    ).toBe('/images/logo.png');

    // Inputs start empty with autofill disabled on initial load
    const emailInput = screen.getByLabelText('Email address') as HTMLInputElement;
    const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(emailInput.value).toBe('');
    expect(passwordInput.value).toBe('');
    expect(emailInput.form?.getAttribute('autocomplete')).toBe('off');

    // Password visibility eye toggle switches input type
    expect(passwordInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput.type).toBe('text');

    // OAuth links point to pluggable backend endpoints
    const googleLink = screen.getByRole('link', { name: 'Google' });
    const githubLink = screen.getByRole('link', { name: 'GitHub' });
    expect(googleLink.getAttribute('href')).toBe(
      'http://localhost:4000/api/auth/oauth/google',
    );
    expect(githubLink.getAttribute('href')).toBe(
      'http://localhost:4000/api/auth/oauth/github',
    );

    // Switch to Create Account tab
    fireEvent.click(screen.getByRole('tab', { name: 'Create Account' }));
    expect(screen.getByText('Create your account')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Elena Rostova' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'elena.rostova@example.org' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'StrongPassword123!' },
    });

    // Submitting without Law 25 consent shows validation error
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('alert').textContent).toContain('Law 25');

    // Accept consent and submit
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    await waitFor(() => {
      expect(screen.getByText('Dashboard Page')).toBeTruthy();
    });
  });

  it('requests a password reset link on /forgot-password and sets a new password with live strength meter on /reset-password', async () => {
    const fetchImpl = vi.fn(async () =>
      makeJsonResponse({ data: { accepted: true, reset: true } }),
    ) as unknown as typeof fetch;

    renderAuthRoutes('/forgot-password', fetchImpl);

    fireEvent.change(screen.getByLabelText('Account email'), {
      target: { value: 'elena.rostova@example.org' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send Reset Link' }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'password reset link has been sent',
      );
    });

    // Clean up and open /reset-password with token in query string
    cleanup();
    renderAuthRoutes('/reset-password?token=reset_tok_abc', fetchImpl);

    const tokenInput = screen.getByLabelText(
      'Recovery token',
    ) as HTMLInputElement;
    expect(tokenInput.value).toBe('reset_tok_abc');

    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'BrandNewPassword123!' },
    });
    expect(screen.getByTestId('password-strength-label').textContent).toBe(
      'Strong',
    );

    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'MismatchPassword123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    expect(screen.getByRole('alert').textContent).toContain('do not match');

    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'BrandNewPassword123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain(
        'password has been updated',
      );
    });
  });
});
