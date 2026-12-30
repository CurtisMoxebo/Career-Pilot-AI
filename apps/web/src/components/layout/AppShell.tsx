import type { Locale, ThemeMode } from '@careerpilot/shared';
import { useState, type ReactNode } from 'react';
import type { TranslationKey } from '../../i18n/messages.js';
import { useI18n } from '../../providers/i18n-provider.js';
import { HeaderControls } from './HeaderControls.js';

export type NavRouteId =
  | 'dashboard'
  | 'jobs'
  | 'resumes'
  | 'applications'
  | 'interview-prep'
  | 'career-coach'
  | 'profile';

interface NavItemConfig {
  readonly id: NavRouteId;
  readonly labelKey: TranslationKey;
  readonly shortLabelKey?: TranslationKey;
  readonly icon: string;
}

const PRIMARY_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'dashboard',
    labelKey: 'nav.dashboard',
    shortLabelKey: 'nav.home',
    icon: 'grid_view',
  },
  {
    id: 'jobs',
    labelKey: 'nav.jobs',
    shortLabelKey: 'nav.jobsShort',
    icon: 'work_outline',
  },
  { id: 'resumes', labelKey: 'nav.resumes', icon: 'description' },
  {
    id: 'applications',
    labelKey: 'nav.applications',
    shortLabelKey: 'nav.pipelineShort',
    icon: 'view_kanban',
  },
  {
    id: 'interview-prep',
    labelKey: 'nav.interviewPrep',
    icon: 'record_voice_over',
  },
  {
    id: 'career-coach',
    labelKey: 'nav.careerCoach',
    shortLabelKey: 'nav.coachShort',
    icon: 'auto_awesome',
  },
];

const MOBILE_PRIMARY_TABS: readonly NavRouteId[] = [
  'dashboard',
  'jobs',
  'applications',
  'career-coach',
];

const MOBILE_MORE_ITEMS: readonly NavItemConfig[] = [
  { id: 'resumes', labelKey: 'nav.resumes', icon: 'description' },
  {
    id: 'interview-prep',
    labelKey: 'nav.interviewPrep',
    icon: 'record_voice_over',
  },
  { id: 'profile', labelKey: 'nav.profileSettings', icon: 'settings' },
];

export interface AppShellProps {
  readonly activeRoute: NavRouteId;
  readonly onNavigate: (route: NavRouteId) => void;
  readonly title: string;
  readonly subtitle?: string;
  readonly headerAction?: ReactNode;
  readonly unreadNotifications?: number;
  readonly onLocaleSelect?: (locale: Locale) => void;
  readonly onThemeSelect?: (theme: ThemeMode) => void;
  readonly children: ReactNode;
}

export function AppShell({
  activeRoute,
  onNavigate,
  title,
  subtitle,
  headerAction,
  unreadNotifications = 0,
  onLocaleSelect,
  onThemeSelect,
  children,
}: AppShellProps) {
  const { t } = useI18n();
  const [moreOpen, setMoreOpen] = useState(false);

  const handleSelectRoute = (route: NavRouteId) => {
    setMoreOpen(false);
    onNavigate(route);
  };

  return (
    <div className="flex min-h-screen bg-surface text-on-surface">
      {/* Desktop Fixed 240px Left Navigation Rail */}
      <aside
        aria-label="Primary navigation"
        className="hidden w-60 shrink-0 flex-col justify-between border-r border-outline-variant bg-surface-low p-4 md:sticky md:top-0 md:flex md:h-screen md:overflow-y-auto"
      >
        <div>
          <div className="mb-6 flex items-center gap-2.5 px-2">
            <img
              src="/images/logo.png"
              alt={t('app.name')}
              className="h-8 w-8 rounded-[6px] border border-outline-variant object-cover"
            />
            <div>
              <p className="text-sm font-semibold text-on-surface">
                {t('app.name')}
              </p>
              <p className="font-mono text-[11px] text-on-surface-variant">
                {t('common.workspace')}
              </p>
            </div>
          </div>

          <nav className="flex flex-col gap-1">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const isActive = item.id === activeRoute;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectRoute(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-[6px] px-3 py-2 text-left text-sm font-medium transition-colors duration-120 ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[18px]"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span>{t(item.labelKey)}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-outline-variant pt-3">
          <button
            type="button"
            onClick={() => handleSelectRoute('profile')}
            aria-current={activeRoute === 'profile' ? 'page' : undefined}
            className={`flex w-full cursor-pointer items-center gap-2.5 rounded-[6px] px-3 py-2 text-left text-sm font-medium transition-colors duration-120 ${
              activeRoute === 'profile'
                ? 'bg-primary-container text-on-primary-container'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            <span
              className="material-symbols-outlined text-[18px]"
              aria-hidden="true"
            >
              settings
            </span>
            <span>{t('nav.profileSettings')}</span>
          </button>
        </div>
      </aside>

      {/* Main Fluid Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-4 border-b border-outline-variant bg-surface px-4 py-4 md:px-8">
          <div className="min-w-0">
            <h1 className="truncate font-display text-3xl text-on-surface md:text-4xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-0.5 truncate text-xs text-on-surface-variant md:text-sm">
                {subtitle}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <HeaderControls
              unreadNotifications={unreadNotifications}
              onLocaleSelect={onLocaleSelect}
              onThemeSelect={onThemeSelect}
            />
            {headerAction ? (
              <div className="hidden sm:block">{headerAction}</div>
            ) : null}
          </div>
        </header>

        {/* Page Body (pb-20 prevents overlap with fixed mobile bottom nav) */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-20 md:px-8 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile "More" Drawer */}
      {moreOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('nav.more')}
          className="fixed inset-x-0 bottom-16 z-40 border-t border-outline-variant bg-surface-field p-4 shadow-lg md:hidden"
        >
          <div className="flex flex-col gap-1">
            {MOBILE_MORE_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectRoute(item.id)}
                className="flex cursor-pointer items-center gap-3 rounded-[6px] px-3 py-2.5 text-left text-sm font-medium text-on-surface hover:bg-surface-low"
              >
                <span
                  className="material-symbols-outlined text-[18px]"
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span>{t(item.labelKey)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Mobile Persistent 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-outline-variant bg-surface-field px-2 md:hidden"
      >
        {MOBILE_PRIMARY_TABS.map((routeId) => {
          const item = PRIMARY_NAV_ITEMS.find((i) => i.id === routeId)!;
          const isActive = item.id === activeRoute;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectRoute(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex cursor-pointer flex-col items-center gap-0.5 px-2 py-1 text-xs font-medium ${
                isActive ? 'text-primary' : 'text-on-surface-variant'
              }`}
            >
              <span
                className="material-symbols-outlined text-[20px]"
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <span>{t(item.shortLabelKey ?? item.labelKey)}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          className="flex cursor-pointer flex-col items-center gap-0.5 px-2 py-1 text-xs font-medium text-on-surface-variant"
        >
          <span
            className="material-symbols-outlined text-[20px]"
            aria-hidden="true"
          >
            more_horiz
          </span>
          <span>{t('nav.more')}</span>
        </button>
      </nav>
    </div>
  );
}
