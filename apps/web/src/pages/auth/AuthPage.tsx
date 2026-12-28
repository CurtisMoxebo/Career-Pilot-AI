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

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.18 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.04A7.18 7.18 0 0 1 4.66 12c0-.71.13-1.4.37-2.04V6.82H1.03A11.97 11.97 0 0 0 0 12c0 1.94.46 3.77 1.03 5.18l4-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.82 1.03 6.82l4 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"
      />
    </svg>
  );
}

export function AuthPage({ mode }: AuthPageProps) {
  const { t } = useI18n();
  const { login, register, getOAuthUrl } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    >
      <Tabs
        items={tabs}
        value={mode}
        onChange={handleTabChange}
        ariaLabel={t('auth.tabsLabel')}
        fullWidth
      />

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex flex-col gap-4"
        noValidate
      >
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-[6px] border border-error bg-error-container px-3 py-2 text-xs font-medium text-on-error-container"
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

        <Input
          label={t('auth.passwordLabel')}
          labelAction={
            mode === 'login' ? (
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-primary hover:underline"
              >
                {t('auth.forgotPasswordLink')}
              </Link>
            ) : undefined
          }
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? t('auth.hidePassword') : t('auth.showPassword')
              }
              className="inline-flex cursor-pointer items-center justify-center text-on-surface-variant hover:text-on-surface"
            >
              <span
                className="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          }
          name="password"
          type={showPassword ? 'text' : 'password'}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          placeholder={t('auth.passwordPlaceholder')}
          hint={mode === 'register' ? t('auth.passwordHint') : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {mode === 'register' ? (
          <label className="flex items-start gap-2 text-xs leading-4 text-on-surface-variant">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded-[4px] border-outline-variant accent-primary"
            />
            <span className="text-pretty">{t('auth.consentLabel')}</span>
          </label>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          loading={isSubmitting}
          className="w-full py-2.5"
        >
          {mode === 'login'
            ? t('auth.signInSubmit')
            : t('auth.registerSubmit')}
        </Button>
      </form>

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-outline-variant" />
        <span className="text-xs text-on-surface-variant">
          {t('auth.orContinueWith')}
        </span>
        <div className="h-px flex-1 bg-outline-variant" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <a
          href={getOAuthUrl('google')}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-outline-variant bg-surface-field px-3 py-2 text-xs font-semibold text-on-surface transition-colors duration-120 hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
        >
          <GoogleIcon />
          <span>{t('auth.continueWithGoogle')}</span>
        </a>
        <a
          href={getOAuthUrl('github')}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-outline-variant bg-surface-field px-3 py-2 text-xs font-semibold text-on-surface transition-colors duration-120 hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
        >
          <GitHubIcon />
          <span>{t('auth.continueWithGitHub')}</span>
        </a>
      </div>
    </AuthSplitLayout>
  );
}
