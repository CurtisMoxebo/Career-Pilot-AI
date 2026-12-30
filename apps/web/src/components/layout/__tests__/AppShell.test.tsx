import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../providers/i18n-provider.js';
import { ThemeProvider } from '../../../providers/theme-provider.js';
import { AppShell } from '../AppShell.js';

describe('AppShell and HeaderControls', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('renders desktop rail with logo, switches languages via SVG flag dropdown, toggles theme, and opens mobile More drawer', () => {
    const onNavigate = vi.fn();

    render(
      <ThemeProvider initialTheme="light">
        <I18nProvider initialLocale="en">
          <AppShell
            activeRoute="dashboard"
            onNavigate={onNavigate}
            title="Career Overview"
            subtitle="3 follow-ups due this week"
            unreadNotifications={2}
          >
            <p>Main content</p>
          </AppShell>
        </I18nProvider>
      </ThemeProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Career Overview' })).toBeTruthy();
    expect(screen.getByTestId('unread-badge').textContent).toBe('2');
    expect(screen.getByAltText('CareerPilot AI').getAttribute('src')).toBe(
      '/images/logo.png',
    );
    const desktopRail = screen.getByRole('complementary', {
      name: 'Primary navigation',
    });
    expect(desktopRail.className).toContain('md:sticky');
    expect(desktopRail.className).toContain('md:h-screen');

    // Open SVG flag language dropdown and switch to French
    fireEvent.click(screen.getByRole('button', { name: 'Language' }));
    fireEvent.click(screen.getByRole('option', { name: /Français/i }));
    expect(
      screen.getByRole('button', { name: /Tableau de bord/i }),
    ).toBeTruthy();

    // Toggle theme to dark
    fireEvent.click(
      screen.getByRole('button', { name: 'Passer en mode sombre' }),
    );
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Open mobile More drawer and navigate to Profile & Settings
    fireEvent.click(screen.getByRole('button', { name: /Plus/i }));
    const profileButtons = screen.getAllByRole('button', {
      name: /Profil et paramètres/i,
    });
    fireEvent.click(profileButtons[profileButtons.length - 1]!);
    expect(onNavigate).toHaveBeenCalledWith('profile');
  });
});
