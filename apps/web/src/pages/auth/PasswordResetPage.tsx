import { AUTH_LIMITS } from '@careerpilot/shared';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthSplitLayout } from '../../components/auth/AuthSplitLayout.js';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { Tabs, type TabItem } from '../../components/ui/Tabs.js';
import type { TranslationKey } from '../../i18n/messages.js';
import { ApiClientError } from '../../lib/api-client.js';
import { useAuth } from '../../providers/auth-provider.js';
import { useI18n } from '../../providers/i18n-provider.js';

export type PasswordResetMode = 'forgot' | 'reset';

export interface PasswordResetPageProps {
  readonly mode: PasswordResetMode;
}

function evaluatePasswordStrength(password: string): {
  readonly score: 0 | 1 | 2 | 3 | 4;
  readonly labelKey: TranslationKey;
} {
  if (!password) {
    return { score: 0, labelKey: 'auth.strengthWeak' };
  }
  let score = 0;
  if (password.length >= AUTH_LIMITS.PASSWORD_MIN_LENGTH) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) score += 1;

  const clamped = Math.max(1, Math.min(4, score)) as 1 | 2 | 3 | 4;
  const labelMap: Record<1 | 2 | 3 | 4, TranslationKey> = {
    1: 'auth.strengthWeak',
    2: 'auth.strengthFair',
    3: 'auth.strengthGood',
    4: 'auth.strengthStrong',
  };
  return { score: clamped, labelKey: labelMap[clamped] };
}

export function PasswordResetPage({ mode }: PasswordResetPageProps) {
  const { t } = useI18n();
  const { requestPasswordReset, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [token, setToken] = useState(() => searchParams.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strength = useMemo(
    () => evaluatePasswordStrength(newPassword),
    [newPassword],
  );

  const tabs: readonly TabItem<PasswordResetMode>[] = [
    { value: 'forgot', label: t('auth.tabRequestLink') },
    { value: 'reset', label: t('auth.tabSetPassword') },
  ];

  const handleTabChange = (nextMode: PasswordResetMode) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    navigate(nextMode === 'forgot' ? '/forgot-password' : '/reset-password');
  };

  const resolveApiError = (error: unknown): string => {
    if (error instanceof ApiClientError) {
      const key = `error.${error.code}` as TranslationKey;
      const translated = t(key);
      return translated !== key ? translated : error.message;
    }
    return t('error.INTERNAL_SERVER_ERROR');
  };

  const handleForgotSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    try {
      await requestPasswordReset({ email: email.trim() });
      setSuccessMessage(t('auth.forgotSuccess'));
    } catch (error) {
      setErrorMessage(resolveApiError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (newPassword.length < AUTH_LIMITS.PASSWORD_MIN_LENGTH) {
      setErrorMessage(t('auth.passwordTooShortError'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage(t('auth.passwordMismatchError'));
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPassword({ token: token.trim(), newPassword });
      setSuccessMessage(t('auth.resetSuccess'));
    } catch (error) {
      setErrorMessage(resolveApiError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      title={mode === 'forgot' ? t('auth.forgotTitle') : t('auth.resetTitle')}
      subtitle={
        mode === 'forgot' ? t('auth.forgotSubtitle') : t('auth.resetSubtitle')
      }
    >
      <Tabs
        items={tabs}
        value={mode}
        onChange={handleTabChange}
        ariaLabel={t('auth.resetTabsLabel')}
        fullWidth
      />

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-[6px] border border-error bg-error-container px-3 py-2 text-xs font-medium text-on-error-container"
        >
          {errorMessage}
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="rounded-[6px] border border-primary/40 bg-surface-low px-3 py-2 text-xs font-medium text-on-surface"
        >
          {successMessage}
        </div>
      ) : null}

      {mode === 'forgot' ? (
        <form
          onSubmit={(e) => void handleForgotSubmit(e)}
          className="flex flex-col gap-4"
          autoComplete="off"
          noValidate
        >
          <Input
            label={t('auth.forgotEmailLabel')}
            name="email"
            type="email"
            autoComplete="off"
            placeholder={t('auth.emailPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <div className="hidden items-start gap-2 rounded-[6px] border border-outline-variant bg-surface-low p-3 sm:flex">
            <span
              className="material-symbols-outlined shrink-0 text-[18px] text-primary"
              aria-hidden="true"
            >
              mark_email_read
            </span>
            <p className="text-xs leading-4 text-on-surface-variant text-pretty">
              {t('auth.forgotInfoNotice')}
            </p>
          </div>

          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            className="w-full py-2.5"
          >
            {t('auth.forgotSubmit')}
          </Button>
        </form>
      ) : (
        <form
          onSubmit={(e) => void handleResetSubmit(e)}
          className="flex flex-col gap-4"
          autoComplete="off"
          noValidate
        >
          <Input
            label={t('auth.resetTokenLabel')}
            name="token"
            type="text"
            autoComplete="off"
            placeholder={t('auth.resetTokenPlaceholder')}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
          />

          <Input
            label={t('auth.newPasswordLabel')}
            name="newPassword"
            type={showNewPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder={t('auth.passwordPlaceholder')}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            rightElement={
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={
                  showNewPassword
                    ? t('auth.hidePassword')
                    : t('auth.showPassword')
                }
                className="inline-flex cursor-pointer items-center justify-center text-on-surface-variant hover:text-on-surface"
              >
                <span
                  className="material-symbols-outlined text-[18px]"
                  aria-hidden="true"
                >
                  {showNewPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            }
            required
          />

          <Input
            label={t('auth.confirmPasswordLabel')}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder={t('auth.passwordPlaceholder')}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant">
                {t('auth.passwordStrengthLabel')}
              </span>
              <span
                data-testid="password-strength-label"
                className="font-mono text-xs font-medium text-primary"
              >
                {t(strength.labelKey)}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[1, 2, 3, 4].map((segment) => (
                <div
                  key={segment}
                  className={`h-1.5 rounded-full transition-colors duration-120 ${
                    segment <= strength.score
                      ? 'bg-primary'
                      : 'bg-outline-variant/40'
                  }`}
                />
              ))}
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            className="w-full py-2.5"
          >
            {t('auth.resetSubmit')}
          </Button>
        </form>
      )}

      <div className="text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          <span
            className="material-symbols-outlined text-[16px]"
            aria-hidden="true"
          >
            arrow_back
          </span>
          <span>{t('auth.backToSignIn')}</span>
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
