import { loadClientConfig } from './config/client-config.js';
import { ThemeProvider } from './providers/theme-provider.js';

export function App() {
  const config = loadClientConfig();

  return (
    <ThemeProvider>
      <main className="min-h-screen bg-surface p-6 text-on-surface">
        <h1 className="font-serif text-4xl">CareerPilot AI</h1>
        <p data-testid="api-base-url" className="mt-2 font-mono text-sm text-on-surface-variant">
          {config.apiBaseUrl}
        </p>
      </main>
    </ThemeProvider>
  );
}
