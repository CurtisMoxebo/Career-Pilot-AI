import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../config/index.js';
import type { IAIProvider, IFileStorage } from '../../integrations/interfaces/index.js';
import { createContainer } from '../create-container.js';

const BASE_ENV = {
  DATABASE_URL: 'mysql://user:pass@localhost:3306/careerpilot_dev',
  JWT_ACCESS_SECRET: 'super-secret-access-key-1234',
  JWT_REFRESH_SECRET: 'super-secret-refresh-key-5678',
};

describe('createContainer (composition root)', () => {
  it('wires default MVP providers and registries from AppConfig', () => {
    const config = loadConfig({ ...BASE_ENV, AI_PROVIDER: 'gemini' });
    const container = createContainer(config);

    expect(container.aiProvider.providerName).toBe('gemini');
    expect(container.fileStorage.providerName).toBe('local');
    expect(container.emailService.providerName).toBe('console');
    expect(container.taskQueue.providerName).toBe('database');
    expect(container.passwordHasher.algorithmName).toBe('scrypt');
    expect(container.jobSearchProvider.providerName).toBe('mariadb');
    expect(container.resumeParserRegistry.supports('text/plain')).toBe(true);
    expect(container.oauthProviderRegistry.listConfigured()).toEqual([]);
  });

  it('switches AI provider purely via config without modifying callers', () => {
    const config = loadConfig({ ...BASE_ENV, AI_PROVIDER: 'mock' });
    const container = createContainer(config);

    expect(container.aiProvider.providerName).toBe('mock');
  });

  it('allows swapping any provider via overrides for testing or future adapters', async () => {
    const config = loadConfig(BASE_ENV);

    const customAi: IAIProvider = {
      providerName: 'custom-llm',
      generateStructured: async (_p, schema) => schema.parse({}),
      generateText: async () => ({ text: 'custom', modelVersion: 'custom-1' }),
    };

    const customStorage: IFileStorage = {
      providerName: 's3',
      save: async () => 's3-key',
      read: async () => Buffer.from('ok'),
      delete: async () => undefined,
    };

    const container = createContainer(config, {
      aiProvider: customAi,
      fileStorage: customStorage,
    });

    expect(container.aiProvider.providerName).toBe('custom-llm');
    expect(container.fileStorage.providerName).toBe('s3');
    expect(
      (await container.aiProvider.generateText({ systemInstruction: '', userContent: '' }, 'en')).text,
    ).toBe('custom');
  });
});
