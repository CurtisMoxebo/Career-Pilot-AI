import {
  AUTH_LIMITS,
  type Locale,
  type OAuthProviderName,
  type ThemeMode,
} from '@careerpilot/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button.js';
import { Card } from '../../components/ui/Card.js';
import { Input } from '../../components/ui/Input.js';
import { Modal } from '../../components/ui/Modal.js';
import { Select } from '../../components/ui/Select.js';
import { LOCALE_OPTIONS, type TranslationKey } from '../../i18n/messages.js';
import { ApiClientError } from '../../lib/api-client.js';
import { useAuth } from '../../providers/auth-provider.js';
import { useI18n } from '../../providers/i18n-provider.js';
import { useTheme } from '../../providers/theme-provider.js';

interface ConnectedAccountItem {
  readonly provider: OAuthProviderName;
  readonly email: string | null;
  readonly createdAt: string;
}

interface AccountSettingsData {
  readonly id: string;
  readonly email: string;
  readonly hasPassword: boolean;
  readonly preferredLocale: Locale | null;
  readonly preferredTheme: ThemeMode;
  readonly consentVersion: string | null;
  readonly consentAcceptedAt: string | null;
  readonly piiRedactionEnabled: boolean;
  readonly connectedAccounts: readonly ConnectedAccountItem[];
}

function getUserInitials(fullName: string | undefined, email: string | undefined): string {
  const source = fullName?.trim() || email?.trim() || 'U';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function SettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const { themeMode, setThemeMode } = useTheme();
  const { apiClient, user, logout } = useAuth();
  const navigate = useNavigate();

  const [settings, setSettings] = useState<AccountSettingsData | null>(null);
  const [piiRedaction, setPiiRedaction] = useState(
    user?.piiRedactionEnabled ?? true,
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Change Password modal
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  // Delete Account modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    void apiClient
      .get<AccountSettingsData>('/account/settings')
      .then((data) => {
        if (!active) return;
        setSettings(data);
        setPiiRedaction(data.piiRedactionEnabled);
      })
      .catch(() => {
        // Keep fallback state from AuthProvider user if settings fetch fails
      });
    return () => {
      active = false;
    };
  }, [apiClient]);

  const resolveError = (error: unknown): string => {
    if (error instanceof ApiClientError) {
      const key = `error.${error.code}` as TranslationKey;
      const translated = t(key);
      return translated !== key ? translated : error.message;
    }
    return t('error.INTERNAL_SERVER_ERROR');
  };

  const handleThemeChange = async (nextTheme: ThemeMode) => {
    setThemeMode(nextTheme);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await apiClient.patch('/account/ui-preferences', {
        preferredTheme: nextTheme,
      });
      setStatusMessage(t('settings.preferencesSaved'));
    } catch (error) {
      setErrorMessage(resolveError(error));
    }
  };

  const handleLocaleChange = async (nextLocale: Locale) => {
    setLocale(nextLocale);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await apiClient.patch('/account/ui-preferences', {
        preferredLocale: nextLocale,
      });
      setStatusMessage(t('settings.preferencesSaved'));
    } catch (error) {
      setErrorMessage(resolveError(error));
    }
  };

  const handlePiiToggle = async (nextEnabled: boolean) => {
    setPiiRedaction(nextEnabled);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await apiClient.patch('/account/privacy', {
        piiRedactionEnabled: nextEnabled,
      });
      setStatusMessage(t('settings.preferencesSaved'));
    } catch (error) {
      setPiiRedaction(!nextEnabled);
      setErrorMessage(resolveError(error));
    }
  };

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError(null);

    if (newPassword.length < AUTH_LIMITS.PASSWORD_MIN_LENGTH) {
      setPasswordError(t('auth.passwordTooShortError'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t('auth.passwordMismatchError'));
      return;
    }

    setSavingPassword(true);
    try {
      await apiClient.post('/account/change-password', {
        currentPassword,
        newPassword,
      });
      setPasswordModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStatusMessage(t('settings.passwordUpdated'));
    } catch (error) {
      setPasswordError(resolveError(error));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleExportData = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const exported = await apiClient.get<Record<string, unknown>>(
        '/account/export',
      );
      if (typeof URL.createObjectURL === 'function') {
        const blob = new Blob([JSON.stringify(exported, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'careerpilot-account-export.json';
        link.click();
        URL.revokeObjectURL(url);
      }
      setStatusMessage(t('settings.exportSuccess'));
    } catch (error) {
      setErrorMessage(resolveError(error));
    }
  };

  const handleDeleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (deleteConfirmation !== 'DELETE') return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiClient.delete('/account', { confirmation: 'DELETE' });
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      setDeleteError(resolveError(error));
    } finally {
      setDeleting(false);
    }
  };

  const connectedProviders = new Set(
    (settings?.connectedAccounts ?? []).map((acc) => acc.provider),
  );
  const canChangePassword = settings ? settings.hasPassword : true;
  const displayEmail = settings?.email ?? user?.email ?? '';
  const displayName = user?.fullName || displayEmail;

  return (
    <div className="flex flex-col gap-6">
      {/* Identity Header Card (matches Profile & Settings mockup top banner) */}
      <Card>
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container font-mono text-base font-semibold text-on-surface">
            {getUserInitials(user?.fullName, displayEmail)}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-on-surface">
              {displayName}
            </h2>
            <p className="truncate text-sm text-on-surface-variant">
              {displayEmail}
            </p>
          </div>
        </div>
      </Card>

      {statusMessage ? (
        <div
          role="status"
          className="rounded-[6px] border border-primary/40 bg-surface-low px-4 py-2.5 text-sm font-medium text-on-surface"
        >
          {statusMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-[6px] border border-error bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container"
        >
          {errorMessage}
        </div>
      ) : null}

      {/* Account, Security & Preferences */}
      <Card title={t('settings.accountSectionTitle')}>
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Select
              label={t('settings.themeLabel')}
              value={themeMode}
              onChange={(e) =>
                void handleThemeChange(e.target.value as ThemeMode)
              }
              options={[
                { value: 'system', label: t('settings.themeSystem') },
                { value: 'light', label: t('settings.themeLight') },
                { value: 'dark', label: t('settings.themeDark') },
              ]}
            />

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-on-surface">
                {t('settings.passwordLabel')}
              </span>
              <Button
                variant="outline"
                disabled={!canChangePassword}
                onClick={() => setPasswordModalOpen(true)}
                className="justify-start"
              >
                {canChangePassword
                  ? t('settings.changePasswordButton')
                  : t('settings.oauthPasswordManaged')}
              </Button>
            </div>
          </div>

          <Select
            label={t('settings.languageLabel')}
            value={locale}
            onChange={(e) => void handleLocaleChange(e.target.value as Locale)}
            options={LOCALE_OPTIONS.map((opt) => ({
              value: opt.code,
              label: `${opt.flag} ${opt.label} (${opt.shortLabel})`,
            }))}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">
            <span className="text-xs font-semibold text-on-surface">
              {t('settings.connectedAccountsLabel')}
            </span>
            <div className="flex flex-wrap gap-2">
              {(['google', 'github'] as const).map((provider) => {
                const isConnected = connectedProviders.has(provider);
                const label = provider === 'google' ? 'Google' : 'GitHub';
                return (
                  <span
                    key={provider}
                    data-testid={`oauth-status-${provider}`}
                    className="inline-flex items-center gap-1.5 rounded-[6px] border border-outline-variant bg-surface-field px-3 py-1 font-mono text-xs text-on-surface"
                  >
                    <span>{label}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        isConnected ? 'text-primary' : 'text-on-surface-variant'
                      }
                    >
                      {isConnected
                        ? t('settings.connected')
                        : t('settings.notConnected')}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </Card>

      {/* Privacy & AI Consent (Quebec Law 25) */}
      <Card title={t('settings.privacySectionTitle')}>
        <div className="flex flex-col gap-4">
          <label className="flex cursor-pointer items-start justify-between gap-4 border-b border-outline-variant pb-4">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-on-surface">
                {t('settings.piiRedactionTitle')}
              </p>
              <p className="text-xs text-on-surface-variant">
                {t('settings.piiRedactionDescription')}
              </p>
            </div>
            <input
              type="checkbox"
              aria-label={t('settings.piiRedactionTitle')}
              checked={piiRedaction}
              onChange={(e) => void handlePiiToggle(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 rounded-[4px] border-outline-variant accent-primary"
            />
          </label>

          <div className="space-y-0.5 border-b border-outline-variant pb-4">
            <p className="text-sm font-semibold text-on-surface">
              {t('settings.law25Title')}
            </p>
            <p className="font-mono text-xs text-on-surface-variant">
              {t('settings.law25ConsentSummary')}:{' '}
              {settings?.consentVersion ?? user?.consentVersion ?? 'v1.0'}
              {settings?.consentAcceptedAt
                ? ` · ${settings.consentAcceptedAt.slice(0, 10)}`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-on-surface-variant">
              {t('settings.exportDescription')}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleExportData()}
              >
                {t('settings.exportDataButton')}
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setDeleteError(null);
                  setDeleteConfirmation('');
                  setDeleteModalOpen(true);
                }}
              >
                {t('settings.deleteAccountButton')}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Change Password Modal */}
      <Modal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title={t('settings.changePasswordButton')}
      >
        <form
          onSubmit={(e) => void handleChangePassword(e)}
          className="flex flex-col gap-4"
          autoComplete="off"
        >
          {passwordError ? (
            <div
              role="alert"
              className="rounded-[6px] border border-error bg-error-container px-3 py-2 text-xs text-on-error-container"
            >
              {passwordError}
            </div>
          ) : null}

          <Input
            label={t('settings.currentPasswordLabel')}
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <Input
            label={t('auth.newPasswordLabel')}
            type="password"
            autoComplete="new-password"
            hint={t('auth.passwordHint')}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Input
            label={t('auth.confirmPasswordLabel')}
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <Button type="submit" variant="primary" loading={savingPassword}>
            {t('auth.resetSubmit')}
          </Button>
        </form>
      </Modal>

      {/* Delete Account Modal */}
      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title={t('settings.deleteModalTitle')}
      >
        <form
          onSubmit={(e) => void handleDeleteAccount(e)}
          className="flex flex-col gap-4"
          autoComplete="off"
        >
          {deleteError ? (
            <div
              role="alert"
              className="rounded-[6px] border border-error bg-error-container px-3 py-2 text-xs text-on-error-container"
            >
              {deleteError}
            </div>
          ) : null}

          <p className="text-sm text-on-surface-variant">
            {t('settings.deleteModalDescription')}
          </p>
          <Input
            label={t('settings.deleteConfirmLabel')}
            placeholder={t('settings.deleteConfirmPlaceholder')}
            value={deleteConfirmation}
            onChange={(e) => setDeleteConfirmation(e.target.value)}
            required
          />
          <Button
            type="submit"
            variant="danger"
            loading={deleting}
            disabled={deleteConfirmation !== 'DELETE'}
          >
            {t('settings.deleteConfirmSubmit')}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
