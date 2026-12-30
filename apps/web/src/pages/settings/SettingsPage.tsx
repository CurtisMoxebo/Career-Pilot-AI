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
import { Textarea } from '../../components/ui/Textarea.js';
import { Toast } from '../../components/ui/Toast.js';
import type { TranslationKey } from '../../i18n/messages.js';
import { ApiClientError } from '../../lib/api-client.js';
import { useAuth } from '../../providers/auth-provider.js';
import { useI18n } from '../../providers/i18n-provider.js';
import { useTheme } from '../../providers/theme-provider.js';
import {
  CareerPreferencesCard,
  type CareerPreferencesFormState,
} from './CareerPreferencesCard.js';
import { ExperienceEducationSkillsCard } from './ExperienceEducationSkillsCard.js';
import {
  formatCommaList,
  parseCommaList,
  type CareerPreferenceData,
  type EducationData,
  type ExperienceData,
  type UserProfileData,
  type UserSkillData,
} from './profile-types.js';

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

function getUserInitials(
  fullName: string | undefined,
  email: string | undefined,
): string {
  const source = fullName?.trim() || email?.trim() || 'U';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function isValidOptionalUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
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

  // Professional Summary & Contact state
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Experience, Education & Skills collections
  const [experiences, setExperiences] = useState<readonly ExperienceData[]>([]);
  const [educations, setEducations] = useState<readonly EducationData[]>([]);
  const [skills, setSkills] = useState<readonly UserSkillData[]>([]);

  // Career Preferences state
  const [careerPrefs, setCareerPrefs] = useState<CareerPreferencesFormState>({
    targetRolesInput: '',
    preferredLocationsInput: '',
    workMode: '',
    seniorityLevel: '',
    minSalary: '',
    maxSalary: '',
    currency: 'CAD',
    includeRemoteWorldwide: false,
  });
  const [careerPrefsError, setCareerPrefsError] = useState<string | null>(null);
  const [savingCareerPrefs, setSavingCareerPrefs] = useState(false);
  const [savingAll, setSavingAll] = useState(false);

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
    void Promise.allSettled([
      apiClient.get<AccountSettingsData>('/account/settings'),
      apiClient.get<UserProfileData>('/profile'),
      apiClient.get<ExperienceData[]>('/profile/experiences'),
      apiClient.get<EducationData[]>('/profile/educations'),
      apiClient.get<UserSkillData[]>('/profile/skills'),
      apiClient.get<CareerPreferenceData>('/profile/preferences'),
    ]).then(([settingsRes, profileRes, expRes, eduRes, skillRes, prefRes]) => {
      if (!active) return;

      if (settingsRes.status === 'fulfilled' && settingsRes.value?.email) {
        setSettings(settingsRes.value);
        setPiiRedaction(settingsRes.value.piiRedactionEnabled);
      }

      if (profileRes.status === 'fulfilled' && profileRes.value) {
        const p = profileRes.value;
        if (typeof p.fullName === 'string' && p.fullName) {
          setFullName(p.fullName);
        }
        setPhone(typeof p.phone === 'string' ? p.phone : '');
        setLocation(typeof p.location === 'string' ? p.location : '');
        setLinkedinUrl(typeof p.linkedinUrl === 'string' ? p.linkedinUrl : '');
        setPortfolioUrl(
          typeof p.portfolioUrl === 'string' ? p.portfolioUrl : '',
        );
        setSummary(typeof p.summary === 'string' ? p.summary : '');
      }

      if (expRes.status === 'fulfilled' && Array.isArray(expRes.value)) {
        setExperiences(expRes.value);
      }
      if (eduRes.status === 'fulfilled' && Array.isArray(eduRes.value)) {
        setEducations(eduRes.value);
      }
      if (skillRes.status === 'fulfilled' && Array.isArray(skillRes.value)) {
        setSkills(skillRes.value);
      }
      if (prefRes.status === 'fulfilled' && prefRes.value) {
        const cp = prefRes.value;
        const searchSettings = cp.searchSettings ?? {};
        setCareerPrefs({
          targetRolesInput: Array.isArray(cp.targetRoles)
            ? formatCommaList(cp.targetRoles)
            : '',
          preferredLocationsInput: Array.isArray(cp.preferredLocations)
            ? formatCommaList(cp.preferredLocations)
            : '',
          workMode: cp.workMode ?? '',
          seniorityLevel: cp.seniorityLevel ?? '',
          minSalary:
            typeof searchSettings.minSalary === 'number'
              ? String(searchSettings.minSalary)
              : '',
          maxSalary:
            typeof searchSettings.maxSalary === 'number'
              ? String(searchSettings.maxSalary)
              : '',
          currency:
            typeof searchSettings.currency === 'string' &&
            searchSettings.currency
              ? searchSettings.currency
              : 'CAD',
          includeRemoteWorldwide: Boolean(
            searchSettings.includeRemoteWorldwide,
          ),
        });
      }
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

  const showSuccess = (message: string) => {
    setErrorMessage(null);
    setStatusMessage(message);
  };

  const showError = (error: unknown) => {
    setStatusMessage(null);
    setErrorMessage(resolveError(error));
  };

  const persistProfile = async (): Promise<boolean> => {
    setProfileError(null);
    if (!fullName.trim()) {
      setProfileError(t('profile.fullNameRequired'));
      return false;
    }
    if (!isValidOptionalUrl(linkedinUrl) || !isValidOptionalUrl(portfolioUrl)) {
      setProfileError(t('profile.invalidUrl'));
      return false;
    }

    setSavingProfile(true);
    try {
      const updated = await apiClient.put<UserProfileData>('/profile', {
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        location: location.trim() || null,
        linkedinUrl: linkedinUrl.trim() || null,
        portfolioUrl: portfolioUrl.trim() || null,
        summary: summary.trim() || null,
      });
      if (updated?.fullName) {
        setFullName(updated.fullName);
      }
      return true;
    } catch (error) {
      setProfileError(resolveError(error));
      return false;
    } finally {
      setSavingProfile(false);
    }
  };

  const persistCareerPreferences = async (): Promise<boolean> => {
    setCareerPrefsError(null);
    const minSalaryNum = careerPrefs.minSalary.trim()
      ? Number(careerPrefs.minSalary)
      : null;
    const maxSalaryNum = careerPrefs.maxSalary.trim()
      ? Number(careerPrefs.maxSalary)
      : null;
    if (
      minSalaryNum !== null &&
      maxSalaryNum !== null &&
      maxSalaryNum < minSalaryNum
    ) {
      setCareerPrefsError(t('profile.salaryRangeError'));
      return false;
    }

    setSavingCareerPrefs(true);
    try {
      await apiClient.put<CareerPreferenceData>('/profile/preferences', {
        targetRoles: parseCommaList(careerPrefs.targetRolesInput),
        preferredLocations: parseCommaList(careerPrefs.preferredLocationsInput),
        workMode: careerPrefs.workMode || null,
        seniorityLevel: careerPrefs.seniorityLevel || null,
        searchSettings: {
          includeRemoteWorldwide: careerPrefs.includeRemoteWorldwide,
          minSalary: minSalaryNum,
          maxSalary: maxSalaryNum,
          currency: careerPrefs.currency.trim() || 'CAD',
          aiOutputLocale: locale,
        },
      });
      return true;
    } catch (error) {
      setCareerPrefsError(resolveError(error));
      return false;
    } finally {
      setSavingCareerPrefs(false);
    }
  };

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setStatusMessage(null);
    const ok = await persistProfile();
    if (ok) showSuccess(t('profile.profileSaved'));
  };

  const handleSaveCareerPreferences = async (event: FormEvent) => {
    event.preventDefault();
    setStatusMessage(null);
    const ok = await persistCareerPreferences();
    if (ok) showSuccess(t('profile.careerPreferencesSaved'));
  };

  const handleSaveAllChanges = async () => {
    setSavingAll(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const [profileOk, prefsOk] = await Promise.all([
        persistProfile(),
        persistCareerPreferences(),
      ]);
      if (profileOk && prefsOk) {
        showSuccess(t('profile.allChangesSaved'));
      }
    } finally {
      setSavingAll(false);
    }
  };

  const handleThemeChange = async (nextTheme: ThemeMode) => {
    setThemeMode(nextTheme);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await apiClient.patch('/account/ui-preferences', {
        preferredTheme: nextTheme,
      });
      showSuccess(t('settings.preferencesSaved'));
    } catch (error) {
      showError(error);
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
      showSuccess(t('settings.preferencesSaved'));
    } catch (error) {
      showError(error);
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
      showSuccess(t('settings.preferencesSaved'));
    } catch (error) {
      setPiiRedaction(!nextEnabled);
      showError(error);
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
      showSuccess(t('settings.passwordUpdated'));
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
      showSuccess(t('settings.exportSuccess'));
    } catch (error) {
      showError(error);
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
  const displayName = fullName.trim() || user?.fullName || displayEmail;
  const currentRoleTitle = experiences[0]?.title ?? '';
  const identitySubtitle = [currentRoleTitle, location.trim(), displayEmail]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex flex-col gap-6">
      {/* Identity Header Card (matches Profile & Settings mockup top banner) */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container font-mono text-base font-semibold text-on-surface">
              {getUserInitials(displayName, displayEmail)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold text-on-surface">
                {displayName}
              </h2>
              <p className="truncate text-sm text-on-surface-variant">
                {identitySubtitle}
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            loading={savingAll}
            onClick={() => void handleSaveAllChanges()}
          >
            {t('profile.saveChanges')}
          </Button>
        </div>
      </Card>

      {statusMessage ? (
        <Toast
          tone="success"
          message={statusMessage}
          dismissLabel={t('common.close')}
          onDismiss={() => setStatusMessage(null)}
        />
      ) : null}

      {errorMessage ? (
        <Toast
          tone="error"
          message={errorMessage}
          dismissLabel={t('common.close')}
          onDismiss={() => setErrorMessage(null)}
        />
      ) : null}

      {/* Professional Summary & Contact */}
      <Card title={t('profile.summarySectionTitle')}>
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="flex flex-col gap-4"
          noValidate
        >
          {profileError ? (
            <div
              role="alert"
              className="rounded-[6px] border border-error bg-error-container px-3 py-2 text-xs text-on-error-container"
            >
              {profileError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              label={t('auth.fullNameLabel')}
              placeholder={t('auth.fullNamePlaceholder')}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <Input
              label={t('auth.emailLabel')}
              type="email"
              value={displayEmail}
              disabled
              readOnly
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              label={t('profile.phoneLabel')}
              placeholder={t('profile.phonePlaceholder')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label={t('profile.locationLabel')}
              placeholder={t('profile.locationPlaceholder')}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              label={t('profile.linkedinLabel')}
              type="url"
              placeholder={t('profile.linkedinPlaceholder')}
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
            />
            <Input
              label={t('profile.portfolioLabel')}
              type="url"
              placeholder={t('profile.portfolioPlaceholder')}
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
            />
          </div>

          <Textarea
            label={t('profile.summaryLabel')}
            placeholder={t('profile.summaryPlaceholder')}
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={savingProfile}
            >
              {t('profile.saveProfile')}
            </Button>
          </div>
        </form>
      </Card>

      {/* Experience, Education & Skills */}
      <ExperienceEducationSkillsCard
        apiClient={apiClient}
        experiences={experiences}
        educations={educations}
        skills={skills}
        onExperiencesChange={setExperiences}
        onEducationsChange={setEducations}
        onSkillsChange={setSkills}
        onSuccess={showSuccess}
        onError={showError}
        resolveError={resolveError}
      />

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

      {/* Career Preferences */}
      <CareerPreferencesCard
        state={careerPrefs}
        locale={locale}
        saving={savingCareerPrefs}
        validationError={careerPrefsError}
        onChange={(patch) =>
          setCareerPrefs((prev) => ({ ...prev, ...patch }))
        }
        onLocaleChange={(next) => void handleLocaleChange(next)}
        onSubmit={(e) => void handleSaveCareerPreferences(e)}
      />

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
        closeLabel={t('common.close')}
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
        closeLabel={t('common.close')}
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
