import { useState } from 'react';
import { AppShell, type NavRouteId } from './components/layout/AppShell.js';
import { Card } from './components/ui/Card.js';
import { loadClientConfig } from './config/client-config.js';
import { I18nProvider, useI18n } from './providers/i18n-provider.js';
import { ThemeProvider } from './providers/theme-provider.js';

function WorkspaceContent() {
  const { t } = useI18n();
  const [activeRoute, setActiveRoute] = useState<NavRouteId>('dashboard');
  const config = loadClientConfig();

  return (
    <AppShell
      activeRoute={activeRoute}
      onNavigate={setActiveRoute}
      title={t('app.name')}
      subtitle={t('app.tagline')}
    >
      <Card title={t('nav.dashboard')}>
        <p
          data-testid="api-base-url"
          className="font-mono text-sm text-on-surface-variant"
        >
          {config.apiBaseUrl}
        </p>
      </Card>
    </AppShell>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <WorkspaceContent />
      </I18nProvider>
    </ThemeProvider>
  );
}
