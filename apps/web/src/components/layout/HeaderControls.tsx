import type { Locale } from '@careerpilot/shared';
import { LOCALE_OPTIONS } from '../../i18n/messages.js';
import { useI18n } from '../../providers/i18n-provider.js';
import { useTheme } from '../../providers/theme-provider.js';

export interface HeaderControlsProps {
  readonly unreadNotifications?: number;
  readonly onNotificationsClick?: () => void;
  readonly showNotifications?: boolean;
}

export function HeaderControls({
  unreadNotifications = 0,
  onNotificationsClick,
  showNotifications = true,
}: HeaderControlsProps) {
  const { locale, setLocale, t } = useI18n();
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div className="flex items-center gap-2">
      {showNotifications ? (
        <button
          type="button"
          onClick={onNotificationsClick}
          aria-label={t('header.notifications')}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-outline-variant bg-surface-lowest text-on-surface hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true">🔔</span>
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

      <select
        aria-label={t('header.language')}
        value={locale}
        onChange={(event) => setLocale(event.target.value as Locale)}
        className="h-9 rounded-md border border-outline-variant bg-surface-lowest px-2.5 text-xs font-semibold text-on-surface hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
      >
        {LOCALE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {opt.flag} {opt.shortLabel}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={
          resolvedTheme === 'dark'
            ? t('header.switchToLight')
            : t('header.switchToDark')
        }
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-outline-variant bg-surface-lowest text-on-surface hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true">{resolvedTheme === 'dark' ? '☀️' : '🌙'}</span>
      </button>
    </div>
  );
}
