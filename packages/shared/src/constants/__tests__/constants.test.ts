import { describe, expect, it } from 'vitest';
import {
  APPLICATION_STAGES,
  DEFAULT_LOCALE,
  DEFAULT_MATCH_WEIGHTS,
  DEFAULT_THEME,
  ERROR_CODES,
  OAUTH_PROVIDERS,
  PAGINATION_DEFAULTS,
  SUPPORTED_LOCALES,
  SUPPORTED_THEMES,
  UPLOAD_LIMITS,
} from '../index.js';

describe('shared constants', () => {
  it('supports English and French with English as default fallback', () => {
    expect(SUPPORTED_LOCALES).toEqual(['en', 'fr']);
    expect(DEFAULT_LOCALE).toBe('en');
  });

  it('supports system, light, and dark themes defaulting to system', () => {
    expect(SUPPORTED_THEMES).toEqual(['system', 'light', 'dark']);
    expect(DEFAULT_THEME).toBe('system');
  });

  it('defines Google and GitHub as supported OAuth providers', () => {
    expect(OAUTH_PROVIDERS).toEqual(['google', 'github']);
  });

  it('defines all 7 application lifecycle stages', () => {
    expect(APPLICATION_STAGES).toEqual([
      'interested',
      'preparing',
      'applied',
      'interview',
      'offer',
      'rejected',
      'withdrawn',
    ]);
  });

  it('ensures default match scoring weights sum to 100%', () => {
    const total = Object.values(DEFAULT_MATCH_WEIGHTS).reduce(
      (sum, weight) => sum + weight,
      0,
    );
    expect(total).toBe(100);
  });

  it('defines consistent upload and pagination limits', () => {
    expect(UPLOAD_LIMITS.MAX_RESUME_SIZE_BYTES).toBe(
      UPLOAD_LIMITS.MAX_RESUME_SIZE_MB * 1024 * 1024,
    );
    expect(PAGINATION_DEFAULTS.DEFAULT_LIMIT).toBeLessThanOrEqual(
      PAGINATION_DEFAULTS.MAX_LIMIT,
    );
  });

  it('contains unique, self-matching i18n error codes', () => {
    const entries = Object.entries(ERROR_CODES);
    const values = entries.map(([, val]) => val);
    expect(new Set(values).size).toBe(values.length);
    for (const [key, val] of entries) {
      expect(val).toBe(key);
    }
  });
});
