import { loadClientConfig } from './config/client-config.js';

export function App() {
  const config = loadClientConfig();

  return (
    <main>
      <h1>CareerPilot AI</h1>
      <p data-testid="api-base-url">{config.apiBaseUrl}</p>
    </main>
  );
}
