import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, DEFAULT_THEME, SUPPORTED_LOCALES } from '@careerpilot/shared';
import { loadClientConfig } from '../client-config.js';

describe('loadClientConfig', () => {
  it('falls back to shared defaults when env values are missing or unsupported', () => {
    const config = loadClientConfig({ VITE_DEFAULT_LOCALE: 'es' });

    expect(config.apiBaseUrl).toBe('/api');
    expect(config.defaultLocale).toBe(DEFAULT_LOCALE);
    expect(config.supportedLocales).toEqual(SUPPORTED_LOCALES);
    expect(config.defaultTheme).toBe(DEFAULT_THEME);
  });

  it('uses explicit valid Vite env values when provided', () => {
    const config = loadClientConfig({
      VITE_API_BASE_URL: 'http://localhost:4000/api',
      VITE_DEFAULT_LOCALE: 'fr',
    });

    expect(config.apiBaseUrl).toBe('http://localhost:4000/api');
    expect(config.defaultLocale).toBe('fr');
  });
});
