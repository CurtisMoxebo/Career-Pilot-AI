import { AUTH_LIMITS } from '@careerpilot/shared';
import { useState, type FormEvent } from 'react';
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

export function PasswordResetPage({ mode }: PasswordResetPageProps) {
  const { t } = useI18n();
  const { requestPasswordReset, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [token, setToken] = useState(() => searchParams.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      headerSlot={
        <Tabs
          items={tabs}
          value={mode}
          onChange={handleTabChange}
          ariaLabel={t('auth.resetTabsLabel')}
        />
      }
    >
      {errorMessage ? (
        <div
          role="alert"
          className="mb-4 rounded-md border border-error bg-error-container px-3 py-2 text-xs font-medium text-on-error-container"
        >
          {errorMessage}
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="mb-4 rounded-md border border-secondary-container bg-secondary-container/20 px-3 py-2 text-xs font-medium text-on-surface"
        >
          {successMessage}
        </div>
      ) : null}

      {mode === 'forgot' ? (
        <form
          onSubmit={(e) => void handleForgotSubmit(e)}
          className="space-y-4"
          noValidate
        >
          <Input
            label={t('auth.emailLabel')}
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t('auth.emailPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            className="w-full"
          >
            {t('auth.forgotSubmit')}
          </Button>
        </form>
      ) : (
        <form
          onSubmit={(e) => void handleResetSubmit(e)}
          className="space-y-4"
          noValidate
        >
          <Input
            label={t('auth.resetTokenLabel')}
            name="token"
            type="text"
            placeholder={t('auth.resetTokenPlaceholder')}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
          />
          <Input
            label={t('auth.newPasswordLabel')}
            name="newPassword"
            type="password"
            autoComplete="new-password"
            hint={t('auth.passwordHint')}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Input
            label={t('auth.confirmPasswordLabel')}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            className="w-full"
          >
            {t('auth.resetSubmit')}
          </Button>
        </form>
      )}

      <div className="mt-5 text-center">
        <Link
          to="/login"
          className="text-xs font-semibold text-primary hover:underline"
        >
          {t('auth.backToSignIn')}
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
