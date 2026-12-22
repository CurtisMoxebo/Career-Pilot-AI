import { describe, expect, it } from 'vitest';
import { DEFAULT_MATCH_WEIGHTS, UPLOAD_LIMITS } from '@careerpilot/shared';
import { loadConfig } from '../index.js';

const VALID_MINIMAL_ENV = {
  DATABASE_URL: 'mysql://user:pass@localhost:3306/careerpilot_dev',
  JWT_ACCESS_SECRET: 'super-secret-access-key-1234',
  JWT_REFRESH_SECRET: 'super-secret-refresh-key-5678',
};

describe('loadConfig', () => {
  it('loads valid environment variables and applies shared defaults', () => {
    const config = loadConfig(VALID_MINIMAL_ENV);

    expect(config.port).toBe(4000);
    expect(config.nodeEnv).toBe('development');
    expect(config.ai.provider).toBe('gemini');
    expect(config.storage.provider).toBe('local');
    expect(config.storage.maxResumeSizeBytes).toBe(
      UPLOAD_LIMITS.MAX_RESUME_SIZE_BYTES,
    );
    expect(config.matchWeights).toEqual(DEFAULT_MATCH_WEIGHTS);
    expect(config.i18n.defaultLocale).toBe('en');
  });

  it('fails fast when required database or JWT secrets are missing', () => {
    expect(() => loadConfig({})).toThrow(/Invalid environment configuration/);
    expect(() =>
      loadConfig({
        DATABASE_URL: 'mysql://localhost:3306/db',
        JWT_ACCESS_SECRET: 'short',
        JWT_REFRESH_SECRET: 'super-secret-refresh-key-5678',
      }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('fails fast when custom match weights do not sum to 100', () => {
    expect(() =>
      loadConfig({
        ...VALID_MINIMAL_ENV,
        MATCH_WEIGHT_SKILLS: '50',
      }),
    ).toThrow(/Match weights must sum to 100/);
  });

  it('accepts custom match weights that sum to 100 and custom provider overrides', () => {
    const config = loadConfig({
      ...VALID_MINIMAL_ENV,
      NODE_ENV: 'production',
      PORT: '4500',
      AI_PROVIDER: 'mock',
      EMAIL_PROVIDER: 'smtp',
      TASK_QUEUE_PROVIDER: 'bullmq',
      DEFAULT_LOCALE: 'fr',
      MATCH_WEIGHT_SKILLS: '40',
      MATCH_WEIGHT_EXPERIENCE: '20',
      MATCH_WEIGHT_RESPONSIBILITIES: '15',
      MATCH_WEIGHT_EDUCATION: '10',
      MATCH_WEIGHT_PREFERENCES: '10',
      MATCH_WEIGHT_SENIORITY: '5',
    });

    expect(config.port).toBe(4500);
    expect(config.nodeEnv).toBe('production');
    expect(config.ai.provider).toBe('mock');
    expect(config.email.provider).toBe('smtp');
    expect(config.taskQueue.provider).toBe('bullmq');
    expect(config.i18n.defaultLocale).toBe('fr');
    expect(config.matchWeights.technicalSkills).toBe(40);
  });
});
