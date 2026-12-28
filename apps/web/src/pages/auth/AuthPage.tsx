import { AUTH_LIMITS } from '@careerpilot/shared';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthSplitLayout } from '../../components/auth/AuthSplitLayout.js';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { Tabs, type TabItem } from '../../components/ui/Tabs.js';
import type { TranslationKey } from '../../i18n/messages.js';
import { ApiClientError } from '../../lib/api-client.js';
import { useAuth } from '../../providers/auth-provider.js';
import { useI18n } from '../../providers/i18n-provider.js';

export type AuthMode = 'login' | 'register';

export interface AuthPageProps {
  readonly mode: AuthMode;
}

export function AuthPage({ mode }: AuthPageProps) {
  const { t } = useI18n();
  const { login, register, getOAuthUrl } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo =
    (location.state as { from?: string } | null)?.from ?? '/dashboard';

  const tabs: readonly TabItem<AuthMode>[] = [
    { value: 'login', label: t('auth.tabSignIn') },
    { value: 'register', label: t('auth.tabCreateAccount') },
  ];

  const handleTabChange = (nextMode: AuthMode) => {
    setErrorMessage(null);
    navigate(nextMode === 'login' ? '/login' : '/register');
  };

  const resolveApiError = (error: unknown): string => {
    if (error instanceof ApiClientError) {
      const key = `error.${error.code}` as TranslationKey;
      const translated = t(key);
      return translated !== key ? translated : error.message;
    }
    return t('error.INTERNAL_SERVER_ERROR');
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (mode === 'register') {
      if (password.length < AUTH_LIMITS.PASSWORD_MIN_LENGTH) {
        setErrorMessage(t('auth.passwordTooShortError'));
        return;
      }
      if (!consentAccepted) {
        setErrorMessage(t('auth.consentRequiredError'));
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email: email.trim(), password });
      } else {
        await register({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          consentAccepted: true,
          consentVersion: 'v1.0',
        });
      }
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setErrorMessage(resolveApiError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      title={
        mode === 'login' ? t('auth.signInTitle') : t('auth.registerTitle')
      }
      subtitle={
        mode === 'login' ? t('auth.signInSubtitle') : t('auth.registerSubtitle')
      }
      headerSlot={
        <Tabs
          items={tabs}
          value={mode}
          onChange={handleTabChange}
          ariaLabel={t('auth.tabsLabel')}
        />
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-md border border-error bg-error-container px-3 py-2 text-xs font-medium text-on-error-container"
          >
            {errorMessage}
          </div>
        ) : null}

        {mode === 'register' ? (
          <Input
            label={t('auth.fullNameLabel')}
            name="fullName"
            type="text"
            autoComplete="name"
            placeholder={t('auth.fullNamePlaceholder')}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        ) : null}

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

        <div className="space-y-1.5">
          <Input
            label={t('auth.passwordLabel')}
            name="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            placeholder={t('auth.passwordPlaceholder')}
            hint={mode === 'register' ? t('auth.passwordHint') : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {mode === 'login' ? (
            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-primary hover:underline"
              >
                {t('auth.forgotPasswordLink')}
              </Link>
            </div>
          ) : null}
        </div>

        {mode === 'register' ? (
          <label className="flex items-start gap-2.5 text-xs text-on-surface-variant">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-outline-variant accent-primary"
            />
            <span>{t('auth.consentLabel')}</span>
          </label>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          loading={isSubmitting}
          className="w-full"
        >
          {mode === 'login'
            ? t('auth.signInSubmit')
            : t('auth.registerSubmit')}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-outline-variant" />
        <span className="text-xs font-medium text-on-surface-variant">
          {t('auth.orContinueWith')}
        </span>
        <div className="h-px flex-1 bg-outline-variant" />
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <a
          href={getOAuthUrl('google')}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-outline-variant bg-surface-lowest px-3 py-2 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
        >
          {t('auth.continueWithGoogle')}
        </a>
        <a
          href={getOAuthUrl('github')}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-outline-variant bg-surface-lowest px-3 py-2 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
        >
          {t('auth.continueWithGitHub')}
        </a>
      </div>
    </AuthSplitLayout>
  );
}
