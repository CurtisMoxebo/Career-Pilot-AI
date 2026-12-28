import type { Locale, ThemeMode } from '@careerpilot/shared';
import { useEffect, useRef, useState } from 'react';
import { LOCALE_OPTIONS } from '../../i18n/messages.js';
import { useI18n } from '../../providers/i18n-provider.js';
import { useTheme } from '../../providers/theme-provider.js';

function LocaleFlagIcon({ locale }: { readonly locale: Locale }) {
  if (locale === 'fr') {
    return (
      <svg
        className="h-3 w-4 shrink-0 overflow-hidden rounded-[2px]"
        viewBox="0 0 24 18"
        aria-hidden="true"
      >
        <rect width="8" height="18" fill="#002395" />
        <rect x="8" width="8" height="18" fill="#FFFFFF" />
        <rect x="16" width="8" height="18" fill="#ED2939" />
      </svg>
    );
  }

  return (
    <svg
      className="h-3 w-4 shrink-0 overflow-hidden rounded-[2px]"
      viewBox="0 0 24 18"
      aria-hidden="true"
    >
      <rect width="24" height="18" fill="#B22234" />
      <path
        d="M0 2.77h24M0 5.54h24M0 8.31h24M0 11.08h24M0 13.85h24M0 16.62h24"
        stroke="#FFFFFF"
        strokeWidth="1.38"
      />
      <rect width="10.5" height="9.7" fill="#3C3B6E" />
    </svg>
  );
}

export interface HeaderControlsProps {
  readonly unreadNotifications?: number;
  readonly onNotificationsClick?: () => void;
  readonly showNotifications?: boolean;
  readonly onLocaleSelect?: (locale: Locale) => void;
  readonly onThemeSelect?: (theme: ThemeMode) => void;
}

export function HeaderControls({
  unreadNotifications = 0,
  onNotificationsClick,
  showNotifications = true,
  onLocaleSelect,
  onThemeSelect,
}: HeaderControlsProps) {
  const { locale, setLocale, t } = useI18n();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const currentLocaleOption =
    LOCALE_OPTIONS.find((opt) => opt.code === locale) ?? LOCALE_OPTIONS[0]!;

  return (
    <div className="flex items-center gap-2">
      {showNotifications ? (
        <button
          type="button"
          onClick={onNotificationsClick}
          aria-label={t('header.notifications')}
          className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[6px] border border-outline-variant bg-surface-field text-on-surface transition-colors duration-120 hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span
            className="material-symbols-outlined text-[18px]"
            aria-hidden="true"
          >
            notifications
          </span>
          {unreadNotifications > 0 ? (
            <span
              data-testid="unread-badge"
              className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-secondary-container px-1 font-mono text-[10px] font-semibold text-on-secondary-container"
            >
              {unreadNotifications}
            </span>
          ) : null}
        </button>
      ) : null}

      <div ref={dropdownRef} className="relative inline-block">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={menuOpen}
          aria-label={t('header.language')}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[6px] border border-outline-variant bg-surface-field px-2.5 text-on-surface transition-colors duration-120 hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
        >
          <LocaleFlagIcon locale={currentLocaleOption.code} />
          <span className="font-mono text-xs font-medium">
            {currentLocaleOption.shortLabel}
          </span>
          <span
            className="material-symbols-outlined text-[16px] text-on-surface-variant"
            aria-hidden="true"
          >
            expand_more
          </span>
        </button>

        {menuOpen ? (
          <div
            role="listbox"
            aria-label={t('header.selectLanguage')}
            className="absolute right-0 top-full z-30 mt-1 flex min-w-[148px] flex-col gap-0.5 rounded-[6px] border border-outline-variant bg-surface-field p-1 shadow-md"
          >
            {LOCALE_OPTIONS.map((opt) => {
              const isSelected = opt.code === locale;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setLocale(opt.code);
                    onLocaleSelect?.(opt.code);
                    setMenuOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-primary/10 text-primary'
                      : 'text-on-surface hover:bg-surface-low'
                  }`}
                >
                  <LocaleFlagIcon locale={opt.code} />
                  <span>{opt.label}</span>
                  <span className="ml-auto font-mono text-[11px] opacity-80">
                    {opt.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => {
          const nextTheme: ThemeMode =
            resolvedTheme === 'dark' ? 'light' : 'dark';
          toggleTheme();
          onThemeSelect?.(nextTheme);
        }}
        aria-label={
          resolvedTheme === 'dark'
            ? t('header.switchToLight')
            : t('header.switchToDark')
        }
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[6px] border border-outline-variant bg-surface-field text-on-surface transition-colors duration-120 hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span
          className="material-symbols-outlined text-[18px]"
          aria-hidden="true"
        >
          {resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'}
        </span>
      </button>
    </div>
  );
}
