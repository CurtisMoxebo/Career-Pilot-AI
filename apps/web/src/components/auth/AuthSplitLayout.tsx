import type { ReactNode } from 'react';
import { HeaderControls } from '../layout/HeaderControls.js';
import { useI18n } from '../../providers/i18n-provider.js';

export interface AuthSplitLayoutProps {
  readonly title: string;
  readonly subtitle: string;
  readonly headerSlot?: ReactNode;
  readonly children: ReactNode;
}

export function AuthSplitLayout({
  title,
  subtitle,
  headerSlot,
  children,
}: AuthSplitLayoutProps) {
  const { t } = useI18n();

  return (
    <div className="grid min-h-screen bg-surface text-on-surface lg:grid-cols-2">
      {/* Desktop brand panel */}
      <aside className="hidden flex-col justify-between border-r border-outline-variant bg-surface-low p-10 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-container font-mono text-base font-bold text-on-primary">
            CP
          </div>
          <span className="text-lg font-bold tracking-tight text-on-surface">
            {t('app.name')}
          </span>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-bold tracking-tight text-on-surface">
            {t('auth.brandHeadline')}
          </h1>
          <ul className="space-y-3 text-sm text-on-surface-variant">
            <li className="flex items-start gap-2.5">
              <span aria-hidden="true" className="mt-0.5 text-primary">
                ✓
              </span>
              <span>{t('auth.brandPoint1')}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span aria-hidden="true" className="mt-0.5 text-primary">
                ✓
              </span>
              <span>{t('auth.brandPoint2')}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span aria-hidden="true" className="mt-0.5 text-primary">
                ✓
              </span>
              <span>{t('auth.brandPoint3')}</span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-on-surface-variant">{t('app.tagline')}</p>
      </aside>

      {/* Form panel (desktop right / mobile full) */}
      <div className="flex flex-col">
        <header className="flex items-center justify-between border-b border-outline-variant bg-surface-lowest px-4 py-3 lg:justify-end lg:border-b-0 lg:bg-transparent lg:px-8 lg:py-5">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary-container font-mono text-xs font-bold text-on-primary">
              CP
            </div>
            <span className="text-sm font-bold text-on-surface">
              {t('app.name')}
            </span>
          </div>
          <HeaderControls showNotifications={false} />
        </header>

        <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
          <section className="w-full max-w-md rounded-xl border border-outline-variant bg-surface-lowest p-6 sm:p-8">
            {headerSlot ? <div className="mb-6">{headerSlot}</div> : null}
            <div className="mb-6 space-y-1">
              <h2 className="text-xl font-bold tracking-tight text-on-surface">
                {title}
              </h2>
              <p className="text-sm text-on-surface-variant">{subtitle}</p>
            </div>
            {children}
          </section>
        </main>
      </div>
    </div>
  );
}
