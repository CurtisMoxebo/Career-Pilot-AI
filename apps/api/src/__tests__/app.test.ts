import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '@prisma/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@careerpilot/shared';
import { createApp } from '../app.js';
import { loadConfig } from '../config/index.js';
import { createContainer } from '../container/create-container.js';
import type { ILogger } from '../integrations/interfaces/index.js';

const TEST_ENV = {
  DATABASE_URL: 'mysql://user:pass@localhost:3306/careerpilot_test',
  JWT_ACCESS_SECRET: 'super-secret-access-key-1234',
  JWT_REFRESH_SECRET: 'super-secret-refresh-key-5678',
  AI_PROVIDER: 'mock',
};

describe('createApp HTTP pipeline & /api/health', () => {
  let closeServer: (() => Promise<void>) | undefined;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = undefined;
    }
  });

  async function startTestServer(dbShouldFail = false) {
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const prisma = {
      $queryRaw: dbShouldFail
        ? vi.fn(async () => {
            throw new Error('MariaDB unreachable');
          })
        : vi.fn(async () => [{ '1': 1 }]),
    } as unknown as PrismaClient;

    const config = loadConfig(TEST_ENV);
    const container = createContainer(config, { prisma, logger });
    const app = createApp(container);

    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    closeServer = () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );

    const { port } = server.address() as AddressInfo;
    return { baseUrl: `http://127.0.0.1:${port}`, logger };
  }

  it('returns 200 ok with database connected on GET /api/health and sets X-Request-Id', async () => {
    const { baseUrl, logger } = await startTestServer(false);
    const response = await fetch(`${baseUrl}/api/health`, {
      headers: {
        'X-Request-Id': 'trace_health_01',
        'Accept-Language': 'fr-CA',
      },
    });
    const body = (await response.json()) as {
      data: { status: string; database: string; aiProvider: string };
    };

    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBe('trace_health_01');
    expect(body.data.status).toBe('ok');
    expect(body.data.database).toBe('connected');
    expect(body.data.aiProvider).toBe('mock');
    expect(logger.info).toHaveBeenCalledWith(
      'HTTP request completed',
      expect.objectContaining({
        requestId: 'trace_health_01',
        statusCode: 200,
        locale: 'fr',
      }),
    );
  });

  it('returns 503 degraded on GET /api/health when MariaDB is unreachable', async () => {
    const { baseUrl, logger } = await startTestServer(true);
    const response = await fetch(`${baseUrl}/api/health`);
    const body = (await response.json()) as {
      data: { status: string; database: string };
    };

    expect(response.status).toBe(503);
    expect(body.data.status).toBe('degraded');
    expect(body.data.database).toBe('disconnected');
    expect(logger.error).toHaveBeenCalledWith(
      'Health check database ping failed',
      expect.objectContaining({ error: 'MariaDB unreachable' }),
    );
  });

  it('returns a consistent 404 NOT_FOUND envelope with requestId for unknown routes', async () => {
    const { baseUrl } = await startTestServer(false);
    const response = await fetch(`${baseUrl}/api/does-not-exist`);
    const body = (await response.json()) as {
      error: { code: string; message: string; details: unknown[] };
      requestId: string;
    };

    expect(response.status).toBe(404);
    expect(body.error.code).toBe(ERROR_CODES.NOT_FOUND);
    expect(body.requestId).toMatch(/^req_/);
    expect(response.headers.get('x-request-id')).toBe(body.requestId);
  });
});
