import {
  DEFAULT_LOCALE,
  DEFAULT_THEME,
  SUPPORTED_LOCALES,
  type Locale,
  type ThemeMode,
} from '@careerpilot/shared';

export interface ClientConfig {
  readonly apiBaseUrl: string;
  readonly defaultLocale: Locale;
  readonly supportedLocales: readonly Locale[];
  readonly defaultTheme: ThemeMode;
}

function isSupportedLocale(value: string | undefined): value is Locale {
  return (
    typeof value === 'string' &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

export function loadClientConfig(
  env: Record<string, string | undefined> = import.meta.env,
): ClientConfig {
  return {
    apiBaseUrl: env.VITE_API_BASE_URL?.trim() || '/api',
    defaultLocale: isSupportedLocale(env.VITE_DEFAULT_LOCALE)
      ? env.VITE_DEFAULT_LOCALE
      : DEFAULT_LOCALE,
    supportedLocales: SUPPORTED_LOCALES,
    defaultTheme: DEFAULT_THEME,
  };
}
