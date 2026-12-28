import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { AppShell, type NavRouteId } from './components/layout/AppShell.js';
import { Button } from './components/ui/Button.js';
import { Card } from './components/ui/Card.js';
import { loadClientConfig } from './config/client-config.js';
import type { TranslationKey } from './i18n/messages.js';
import { AuthPage } from './pages/auth/AuthPage.js';
import { PasswordResetPage } from './pages/auth/PasswordResetPage.js';
import { SettingsPage } from './pages/settings/SettingsPage.js';
import {
  AuthProvider,
  ProtectedRoute,
  useAuth,
  type AuthProviderProps,
} from './providers/auth-provider.js';
import { I18nProvider, useI18n } from './providers/i18n-provider.js';
import { ThemeProvider } from './providers/theme-provider.js';

const ROUTE_TO_PATH: Record<NavRouteId, string> = {
  dashboard: '/dashboard',
  jobs: '/jobs',
  resumes: '/resumes',
  applications: '/applications',
  'interview-prep': '/interview-prep',
  'career-coach': '/career-coach',
  profile: '/profile',
};

function resolveNavRoute(pathname: string): NavRouteId {
  if (pathname.startsWith('/jobs')) return 'jobs';
  if (pathname.startsWith('/resumes')) return 'resumes';
  if (pathname.startsWith('/applications')) return 'applications';
  if (pathname.startsWith('/interview-prep')) return 'interview-prep';
  if (pathname.startsWith('/career-coach')) return 'career-coach';
  if (pathname.startsWith('/profile') || pathname.startsWith('/settings')) {
    return 'profile';
  }
  return 'dashboard';
}

function WorkspaceSection({ titleKey }: { readonly titleKey: TranslationKey }) {
  const { t } = useI18n();
  const config = loadClientConfig();

  return (
    <Card title={t(titleKey)}>
      <p
        data-testid="api-base-url"
        className="font-mono text-sm text-on-surface-variant"
      >
        {config.apiBaseUrl}
      </p>
    </Card>
  );
}

const ROUTE_META: Record<
  NavRouteId,
  { readonly titleKey: TranslationKey; readonly subtitleKey: TranslationKey }
> = {
  dashboard: { titleKey: 'nav.dashboard', subtitleKey: 'app.tagline' },
  jobs: { titleKey: 'nav.jobs', subtitleKey: 'app.tagline' },
  resumes: { titleKey: 'nav.resumes', subtitleKey: 'app.tagline' },
  applications: { titleKey: 'nav.applications', subtitleKey: 'app.tagline' },
  'interview-prep': {
    titleKey: 'nav.interviewPrep',
    subtitleKey: 'app.tagline',
  },
  'career-coach': { titleKey: 'nav.careerCoach', subtitleKey: 'app.tagline' },
  profile: {
    titleKey: 'nav.profileSettings',
    subtitleKey: 'settings.pageSubtitle',
  },
};

function ProtectedWorkspaceLayout() {
  const { t } = useI18n();
  const { logout, apiClient } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const activeRoute = resolveNavRoute(location.pathname);
  const meta = ROUTE_META[activeRoute];

  return (
    <AppShell
      activeRoute={activeRoute}
      onNavigate={(nextRoute) => navigate(ROUTE_TO_PATH[nextRoute])}
      title={t(meta.titleKey)}
      subtitle={t(meta.subtitleKey)}
      onLocaleSelect={(preferredLocale) => {
        void apiClient
          .patch('/account/ui-preferences', { preferredLocale })
          .catch(() => {});
      }}
      onThemeSelect={(preferredTheme) => {
        void apiClient
          .patch('/account/ui-preferences', { preferredTheme })
          .catch(() => {});
      }}
      headerAction={
        <Button
          variant="outline"
          size="sm"
          onClick={() => void logout()}
        >
          {t('header.signOut')}
        </Button>
      }
    >
      <Outlet />
    </AppShell>
  );
}

export interface AppRoutesProps {
  readonly authProps?: Omit<AuthProviderProps, 'children'>;
}

export function AppRoutes({ authProps }: AppRoutesProps) {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider {...authProps}>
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

            <Route element={<ProtectedRoute />}>
              <Route element={<ProtectedWorkspaceLayout />}>
                <Route
                  path="/dashboard"
                  element={<WorkspaceSection titleKey="nav.dashboard" />}
                />
                <Route path="/profile" element={<SettingsPage />} />
                <Route
                  path="/resumes"
                  element={<WorkspaceSection titleKey="nav.resumes" />}
                />
                <Route
                  path="/jobs"
                  element={<WorkspaceSection titleKey="nav.jobs" />}
                />
                <Route
                  path="/applications"
                  element={<WorkspaceSection titleKey="nav.applications" />}
                />
                <Route
                  path="/interview-prep"
                  element={<WorkspaceSection titleKey="nav.interviewPrep" />}
                />
                <Route
                  path="/career-coach"
                  element={<WorkspaceSection titleKey="nav.careerCoach" />}
                />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
