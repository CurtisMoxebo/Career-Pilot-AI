import type { ReactNode } from 'react';
import { useI18n } from '../../providers/i18n-provider.js';
import { HeaderControls } from '../layout/HeaderControls.js';

export interface AuthSplitLayoutProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly children: ReactNode;
}

export function AuthSplitLayout({
  title,
  subtitle,
  children,
}: AuthSplitLayoutProps) {
  const { t } = useI18n();

  return (
    <div className="grid min-h-screen grid-cols-1 bg-surface text-on-surface lg:grid-cols-12">
      {/* Left Full-Bleed Editorial Artwork Column (Desktop) */}
      <section className="relative hidden items-center justify-center overflow-hidden border-r border-outline-variant bg-surface-low p-8 lg:col-span-6 lg:flex">
        <img
          src="/images/auth-hero.png"
          alt="CareerPilot AI Editorial Workspace"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-black/35" />
        <div className="relative z-10 flex max-w-lg flex-col items-center gap-2 text-center">
          <h1 className="font-display text-[44px] leading-[48px] tracking-[-0.5px] text-white text-balance">
            {t('app.name')}
          </h1>
          <p className="text-base leading-6 text-white/90 text-pretty">
            {t('app.tagline')}
          </p>
        </div>
      </section>

      {/* Right Auth Column (Desktop) / Full-Height Single Column (Mobile) */}
      <div className="relative flex min-h-screen flex-col justify-between p-4 lg:col-span-6 lg:justify-center lg:p-6">
        {/* Mobile Top Bar */}
        <header className="flex items-center justify-between lg:hidden">
          <div className="flex items-center gap-2">
            <img
              src="/images/logo.png"
              alt="CareerPilot AI Logo"
              className="h-8 w-8 rounded-[6px] border border-outline-variant object-cover"
            />
            <span className="text-base font-semibold text-on-surface">
              {t('app.name')}
            </span>
          </div>
          <HeaderControls showNotifications={false} />
        </header>

        {/* Desktop Floating Top-Right Controls */}
        <div className="absolute top-6 right-6 hidden items-center gap-2 lg:flex">
          <HeaderControls showNotifications={false} />
        </div>

        {/* Centered Auth Form Stack */}
        <main className="mx-auto my-auto flex w-full max-w-md flex-col gap-6 py-4 lg:py-0">
          <div className="flex flex-col items-center gap-2 text-center">
            <img
              src="/images/logo.png"
              alt="CareerPilot AI Logo"
              className="h-14 w-14 rounded-[8px] border border-outline-variant object-cover"
            />
            <h2 className="font-display text-[32px] leading-[38px] tracking-[-0.25px] text-on-surface">
              {title}
            </h2>
            {subtitle ? (
              <p className="text-sm leading-5 text-on-surface-variant text-pretty">
                {subtitle}
              </p>
            ) : null}
          </div>

          {children}
        </main>

        {/* Mobile Bottom Compliance Footer */}
        <footer className="text-center lg:hidden">
          <span className="text-xs text-on-surface-variant">
            {t('auth.law25Footer')}
          </span>
        </footer>
      </div>
    </div>
  );
}
