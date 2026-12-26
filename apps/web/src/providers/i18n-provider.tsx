import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type Locale,
} from '@careerpilot/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { MESSAGES, type TranslationKey } from '../i18n/messages.js';

export const LOCALE_STORAGE_KEY = 'careerpilot_locale';

export interface I18nContextValue {
  readonly locale: Locale;
  readonly setLocale: (locale: Locale) => void;
  readonly t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function isSupportedLocale(value: string | null | undefined): value is Locale {
  return (
    typeof value === 'string' &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

export function detectBrowserLocale(browserLanguage?: string): Locale {
  const raw =
    browserLanguage ??
    (typeof navigator !== 'undefined' ? navigator.language : undefined);
  const short = raw?.trim().toLowerCase().slice(0, 2);
  return isSupportedLocale(short) ? short : DEFAULT_LOCALE;
}

export function resolveInitialLocale(
  userPreferred?: Locale | null,
  stored?: string | null,
  browserLanguage?: string,
): Locale {
  if (isSupportedLocale(userPreferred)) return userPreferred;
  if (isSupportedLocale(stored)) return stored;
  return detectBrowserLocale(browserLanguage);
}

export interface I18nProviderProps {
  readonly children: ReactNode;
  readonly initialLocale?: Locale | null;
  readonly onLocaleChange?: (locale: Locale) => void;
}

export function I18nProvider({
  children,
  initialLocale,
  onLocaleChange,
}: I18nProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const stored =
      typeof window !== 'undefined'
        ? window.localStorage.getItem(LOCALE_STORAGE_KEY)
        : null;
    return resolveInitialLocale(initialLocale, stored);
  });

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback(
    (nextLocale: Locale) => {
      setLocaleState(nextLocale);
      window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
      onLocaleChange?.(nextLocale);
    },
    [onLocaleChange],
  );

  const t = useCallback(
    (key: TranslationKey): string => MESSAGES[locale][key],
    [locale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
