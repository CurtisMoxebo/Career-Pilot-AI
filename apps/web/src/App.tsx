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

function ProtectedWorkspaceLayout() {
  const { t } = useI18n();
  const { logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const activeRoute = resolveNavRoute(location.pathname);

  return (
    <AppShell
      activeRoute={activeRoute}
      onNavigate={(nextRoute) => navigate(ROUTE_TO_PATH[nextRoute])}
      title={t('app.name')}
      subtitle={t('app.tagline')}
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
                <Route
                  path="/profile"
                  element={<WorkspaceSection titleKey="nav.profileSettings" />}
                />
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
                <Route
                  path="/settings"
                  element={<WorkspaceSection titleKey="nav.profileSettings" />}
                />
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
