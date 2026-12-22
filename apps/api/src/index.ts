import 'dotenv/config';
import express from 'express';
import { loadConfig } from './config/index.js';
import { createContainer } from './container/create-container.js';

const config = loadConfig();
const container = createContainer(config);
const app = express();

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    data: {
      status: 'ok',
      env: config.nodeEnv,
      aiProvider: container.aiProvider.providerName,
    },
  });
});

app.listen(config.port, () => {
  container.logger.info('CareerPilot API started', {
    port: config.port,
    env: config.nodeEnv,
    aiProvider: container.aiProvider.providerName,
  });
});
