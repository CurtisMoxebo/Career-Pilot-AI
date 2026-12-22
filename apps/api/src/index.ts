import 'dotenv/config';
import express from 'express';
import { loadConfig } from './config/index.js';

const config = loadConfig();
const app = express();

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ data: { status: 'ok', env: config.nodeEnv } });
});

app.listen(config.port, () => {
  process.stdout.write(`CareerPilot API listening on port ${config.port}\n`);
});
