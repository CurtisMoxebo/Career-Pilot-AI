import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config/index.js';
import { createContainer } from './container/create-container.js';

const config = loadConfig();
const container = createContainer(config);
const app = createApp(container);

app.listen(config.port, () => {
  container.logger.info('CareerPilot API started', {
    port: config.port,
    env: config.nodeEnv,
    aiProvider: container.aiProvider.providerName,
  });
});
