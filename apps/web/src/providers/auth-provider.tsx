import type {
  ForgotPasswordDto,
  Locale,
  LoginDto,
  OAuthProviderName,
  RegisterDto,
  ResetPasswordDto,
  ThemeMode,
} from '@careerpilot/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '../components/ui/Skeleton.js';
import { loadClientConfig } from '../config/client-config.js';
import { ApiClient, ApiClientError } from '../lib/api-client.js';
import { useI18n } from './i18n-provider.js';
import { useTheme } from './theme-provider.js';

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly preferredLocale: Locale | null;
  readonly preferredTheme: ThemeMode;
  readonly piiRedactionEnabled: boolean;
  readonly consentVersion: string;
}

export interface AuthSessionResponse {
  readonly accessToken: string;
  readonly user: AuthUser;
}

export interface AuthContextValue {
  readonly user: AuthUser | null;
  readonly accessToken: string | null;
  readonly isLoading: boolean;
  readonly isAuthenticated: boolean;
  readonly apiClient: ApiClient;
  readonly login: (dto: LoginDto) => Promise<AuthUser>;
  readonly register: (dto: RegisterDto) => Promise<AuthUser>;
  readonly logout: () => Promise<void>;
  readonly refreshSession: () => Promise<AuthSessionResponse | null>;
  readonly requestPasswordReset: (dto: ForgotPasswordDto) => Promise<void>;
  readonly resetPassword: (dto: ResetPasswordDto) => Promise<void>;
  readonly getOAuthUrl: (provider: OAuthProviderName) => string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  readonly children: ReactNode;
  readonly apiBaseUrl?: string;
  readonly fetchImpl?: typeof fetch;
  readonly skipInitialRefresh?: boolean;
  readonly initialUser?: AuthUser | null;
  readonly initialAccessToken?: string | null;
}

export function AuthProvider({
  children,
  apiBaseUrl,
  fetchImpl,
  skipInitialRefresh = false,
  initialUser = null,
  initialAccessToken = null,
}: AuthProviderProps) {
  const { locale, setLocale } = useI18n();
  const { setThemeMode } = useTheme();
  const resolvedBaseUrl = useMemo(
    () => (apiBaseUrl ?? loadClientConfig().apiBaseUrl).replace(/\/+$/, ''),
    [apiBaseUrl],
  );

  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [accessToken, setAccessToken] = useState<string | null>(
    initialAccessToken,
  );
  const [isLoading, setIsLoading] = useState<boolean>(!skipInitialRefresh);

  const tokenRef = useRef<string | null>(initialAccessToken);
  const localeRef = useRef<Locale>(locale);
  tokenRef.current = accessToken;
  localeRef.current = locale;

  const apiClient = useMemo(
    () =>
      new ApiClient({
        baseUrl: resolvedBaseUrl,
        getLocale: () => localeRef.current,
        getAccessToken: () => tokenRef.current,
        fetchImpl,
      }),
    [resolvedBaseUrl, fetchImpl],
  );

  const applySession = useCallback(
    (session: AuthSessionResponse) => {
      tokenRef.current = session.accessToken;
      setAccessToken(session.accessToken);
      setUser(session.user);
      if (session.user.preferredLocale) {
        setLocale(session.user.preferredLocale);
      }
      if (session.user.preferredTheme) {
        setThemeMode(session.user.preferredTheme);
      }
    },
    [setLocale, setThemeMode],
  );

  const clearSession = useCallback(() => {
    tokenRef.current = null;
    setAccessToken(null);
    setUser(null);
  }, []);

  const refreshSession = useCallback(async (): Promise<AuthSessionResponse | null> => {
    try {
      const session = await apiClient.post<AuthSessionResponse>('/api/auth/refresh');
      applySession(session);
      return session;
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        clearSession();
        return null;
      }
      clearSession();
      return null;
    }
  }, [apiClient, applySession, clearSession]);

  useEffect(() => {
    if (skipInitialRefresh) return;
    let active = true;
    void refreshSession().finally(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [refreshSession, skipInitialRefresh]);

  const login = useCallback(
    async (dto: LoginDto): Promise<AuthUser> => {
      const session = await apiClient.post<AuthSessionResponse>(
        '/api/auth/login',
        dto,
      );
      applySession(session);
      return session.user;
    },
    [apiClient, applySession],
  );

  const register = useCallback(
    async (dto: RegisterDto): Promise<AuthUser> => {
      const session = await apiClient.post<AuthSessionResponse>(
        '/api/auth/register',
        dto,
      );
      applySession(session);
      return session.user;
    },
    [apiClient, applySession],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await apiClient.post('/api/auth/logout');
    } finally {
      clearSession();
    }
  }, [apiClient, clearSession]);

  const requestPasswordReset = useCallback(
    async (dto: ForgotPasswordDto): Promise<void> => {
      await apiClient.post('/api/auth/forgot-password', dto);
    },
    [apiClient],
  );

  const resetPassword = useCallback(
    async (dto: ResetPasswordDto): Promise<void> => {
      await apiClient.post('/api/auth/reset-password', dto);
    },
    [apiClient],
  );

  const getOAuthUrl = useCallback(
    (provider: OAuthProviderName): string =>
      `${resolvedBaseUrl}/api/auth/oauth/${provider}`,
    [resolvedBaseUrl],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      isLoading,
      isAuthenticated: Boolean(user && accessToken),
      apiClient,
      login,
      register,
      logout,
      refreshSession,
      requestPasswordReset,
      resetPassword,
      getOAuthUrl,
    }),
    [
      user,
      accessToken,
      isLoading,
      apiClient,
      login,
      register,
      logout,
      refreshSession,
      requestPasswordReset,
      resetPassword,
      getOAuthUrl,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export interface ProtectedRouteProps {
  readonly children?: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        data-testid="auth-loading"
        className="flex min-h-screen items-center justify-center bg-surface p-6"
      >
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children ? <>{children}</> : <Outlet />;
}
