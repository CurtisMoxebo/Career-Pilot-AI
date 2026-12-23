import {
  DEFAULT_THEME,
  SUPPORTED_THEMES,
  type ThemeMode,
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

export const THEME_STORAGE_KEY = 'careerpilot_theme';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeContextValue {
  readonly themeMode: ThemeMode;
  readonly resolvedTheme: ResolvedTheme;
  readonly setThemeMode: (mode: ThemeMode) => void;
  readonly toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isSupportedTheme(value: string | null | undefined): value is ThemeMode {
  return (
    typeof value === 'string' &&
    (SUPPORTED_THEMES as readonly string[]).includes(value)
  );
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveEffectiveTheme(
  mode: ThemeMode,
  prefersDark: boolean,
): ResolvedTheme {
  if (mode === 'system') {
    return prefersDark ? 'dark' : 'light';
  }
  return mode;
}

function readStoredTheme(initialTheme?: ThemeMode): ThemeMode {
  if (initialTheme && isSupportedTheme(initialTheme)) {
    return initialTheme;
  }
  if (typeof window !== 'undefined') {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isSupportedTheme(stored)) {
      return stored;
    }
  }
  return DEFAULT_THEME;
}

export interface ThemeProviderProps {
  readonly children: ReactNode;
  readonly initialTheme?: ThemeMode;
  readonly onThemeChange?: (mode: ThemeMode) => void;
}

export function ThemeProvider({
  children,
  initialTheme,
  onThemeChange,
}: ThemeProviderProps) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() =>
    readStoredTheme(initialTheme),
  );
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    getSystemPrefersDark(),
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const resolvedTheme = resolveEffectiveTheme(themeMode, systemPrefersDark);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  const setThemeMode = useCallback(
    (nextMode: ThemeMode) => {
      setThemeModeState(nextMode);
      window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      onThemeChange?.(nextMode);
    },
    [onThemeChange],
  );

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
  }, [resolvedTheme, setThemeMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeMode,
      resolvedTheme,
      setThemeMode,
      toggleTheme,
    }),
    [themeMode, resolvedTheme, setThemeMode, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
