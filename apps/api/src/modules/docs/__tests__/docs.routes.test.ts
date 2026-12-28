import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '@prisma/client';
import { ERROR_CODES } from '@careerpilot/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../app.js';
import { loadConfig } from '../../../config/index.js';
import { createContainer } from '../../../container/create-container.js';
import type { ILogger } from '../../../integrations/interfaces/index.js';

const BASE_ENV = {
  DATABASE_URL: 'mysql://user:pass@localhost:3306/careerpilot_test',
  JWT_ACCESS_SECRET: 'super-secret-access-key-1234',
  JWT_REFRESH_SECRET: 'super-secret-refresh-key-5678',
  AI_PROVIDER: 'mock',
};

describe('/api/docs Swagger & OpenAPI routes', () => {
  let closeServer: (() => Promise<void>) | undefined;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = undefined;
    }
  });

  async function startServer(envOverrides: Record<string, string> = {}) {
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const prisma = {
      $queryRaw: vi.fn(async () => [{ '1': 1 }]),
    } as unknown as PrismaClient;

    const container = createContainer(
      loadConfig({ ...BASE_ENV, ...envOverrides }),
      { prisma, logger },
    );
    const app = createApp(container);
    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    closeServer = () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );

    const { port } = server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  it('serves OpenAPI 3.0.3 JSON and interactive Swagger UI HTML when enabled', async () => {
    const baseUrl = await startServer({ ENABLE_API_DOCS: 'true' });

    const jsonRes = await fetch(`${baseUrl}/api/docs/openapi.json`);
    expect(jsonRes.status).toBe(200);
    const spec = (await jsonRes.json()) as {
      openapi: string;
      info: { title: string };
    };
    expect(spec.openapi).toBe('3.0.3');
    expect(spec.info.title).toContain('CareerPilot AI');

    const htmlRes = await fetch(`${baseUrl}/api/docs/`);
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.headers.get('content-type')).toContain('text/html');
    const html = await htmlRes.text();
    expect(html).toContain('swagger-ui');
  });

  it('disables /api/docs when ENABLE_API_DOCS is false or in production by default', async () => {
    const baseUrl = await startServer({ NODE_ENV: 'production' });

    const res = await fetch(`${baseUrl}/api/docs/openapi.json`);
    expect(res.status).toBe(404);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe(ERROR_CODES.NOT_FOUND);
  });
});
