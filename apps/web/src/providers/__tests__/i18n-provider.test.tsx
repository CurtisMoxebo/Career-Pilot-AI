import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  detectBrowserLocale,
  I18nProvider,
  LOCALE_STORAGE_KEY,
  resolveInitialLocale,
  useI18n,
} from '../i18n-provider.js';

function I18nConsumer() {
  const { locale, setLocale, t } = useI18n();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="title">{t('nav.dashboard')}</span>
      <button type="button" onClick={() => setLocale('fr')}>
        FR
      </button>
      <button type="button" onClick={() => setLocale('en')}>
        EN
      </button>
    </div>
  );
}

describe('I18nProvider', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('detects English and French browser languages and defaults unsupported ones to en', () => {
    expect(detectBrowserLocale('fr-CA')).toBe('fr');
    expect(detectBrowserLocale('en-US')).toBe('en');
    expect(detectBrowserLocale('es-ES')).toBe('en');
    expect(detectBrowserLocale('de')).toBe('en');
  });

  it('prioritizes user preference, then localStorage, then browser language', () => {
    expect(resolveInitialLocale('fr', 'en', 'en-US')).toBe('fr');
    expect(resolveInitialLocale(null, 'fr', 'en-US')).toBe('fr');
    expect(resolveInitialLocale(null, null, 'fr-FR')).toBe('fr');
    expect(resolveInitialLocale(null, 'invalid', 'ja-JP')).toBe('en');
  });

  it('switches languages, updates document lang, persists to localStorage, and notifies callback', () => {
    const onLocaleChange = vi.fn();
    render(
      <I18nProvider initialLocale="en" onLocaleChange={onLocaleChange}>
        <I18nConsumer />
      </I18nProvider>,
    );

    expect(screen.getByTestId('title').textContent).toBe('Dashboard');

    fireEvent.click(screen.getByRole('button', { name: 'FR' }));
    expect(screen.getByTestId('locale').textContent).toBe('fr');
    expect(screen.getByTestId('title').textContent).toBe('Tableau de bord');
    expect(document.documentElement.lang).toBe('fr');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('fr');
    expect(onLocaleChange).toHaveBeenCalledWith('fr');
  });

  it('throws when useI18n is called outside I18nProvider', () => {
    expect(() => render(<I18nConsumer />)).toThrow(
      /useI18n must be used within an I18nProvider/,
    );
  });
});
