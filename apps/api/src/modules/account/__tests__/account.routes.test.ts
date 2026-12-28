import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '@prisma/client';
import { ERROR_CODES } from '@careerpilot/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../app.js';
import { loadConfig } from '../../../config/index.js';
import { createContainer } from '../../../container/create-container.js';
import { ScryptPasswordHasher } from '../../../integrations/adapters/index.js';
import type {
  IFileStorage,
  ILogger,
} from '../../../integrations/interfaces/index.js';
import type { IAccountRepository } from '../account.repository.js';

const TEST_ENV = {
  DATABASE_URL: 'mysql://user:pass@localhost:3306/careerpilot_test',
  JWT_ACCESS_SECRET: 'super-secret-access-key-1234',
  JWT_REFRESH_SECRET: 'super-secret-refresh-key-5678',
  AI_PROVIDER: 'mock',
};

describe('/api/account HTTP routes', () => {
  let closeServer: (() => Promise<void>) | undefined;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = undefined;
    }
  });

  async function startServer() {
    const hasher = new ScryptPasswordHasher();
    let passwordHash = await hasher.hash('CurrentPass123!');
    let preferredLocale: 'en' | 'fr' | null = 'en';
    let preferredTheme: 'system' | 'light' | 'dark' = 'system';
    let piiRedactionEnabled = true;

    const accountRepository: IAccountRepository = {
      async getSettings(userId) {
        return {
          id: userId,
          email: 'elena@example.org',
          hasPassword: true,
          preferredLocale,
          preferredTheme,
          consentVersion: 'v1.0',
          consentAcceptedAt: '2026-12-20T00:00:00.000Z',
          piiRedactionEnabled,
          connectedAccounts: [
            {
              provider: 'github',
              email: 'elena@example.org',
              createdAt: '2026-12-20T00:00:00.000Z',
            },
          ],
        };
      },
      async updateUiPreferences(_userId, input) {
        if (input.preferredLocale !== undefined) {
          preferredLocale = input.preferredLocale;
        }
        if (input.preferredTheme !== undefined) {
          preferredTheme = input.preferredTheme;
        }
        return { preferredLocale, preferredTheme };
      },
      async updatePrivacySettings(_userId, enabled) {
        piiRedactionEnabled = enabled;
        return { piiRedactionEnabled };
      },
      async findPasswordHash() {
        return { passwordHash };
      },
      async updatePasswordAndRevokeSessions(_userId, nextHash) {
        passwordHash = nextHash;
      },
      async exportUserData(userId) {
        return {
          exportedAt: '2026-12-28T00:00:00.000Z',
          user: {
            id: userId,
            email: 'elena@example.org',
            preferredLocale,
            preferredTheme,
            consentVersion: 'v1.0',
            consentAcceptedAt: '2026-12-20T00:00:00.000Z',
            piiRedactionEnabled,
            createdAt: '2026-12-20T00:00:00.000Z',
          },
          profile: null,
          careerPreference: null,
          oauthAccounts: [],
          skills: [],
          experiences: [],
          educations: [],
          resumes: [],
          savedJobs: [],
          jobMatches: [],
          applications: [],
          coverLetters: [],
          interviewSessions: [],
          careerConversations: [],
          notifications: [],
        };
      },
      async listUserStorageKeys() {
        return ['resumes/u1/file.pdf'];
      },
      async deleteUserAccount() {},
    };

    const fileStorage: IFileStorage = {
      providerName: 'mock-storage',
      save: vi.fn(),
      read: vi.fn(),
      delete: vi.fn(async () => {}),
    };
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const prisma = {
      $queryRaw: vi.fn(async () => [{ '1': 1 }]),
    } as unknown as PrismaClient;

    const container = createContainer(loadConfig(TEST_ENV), {
      prisma,
      logger,
      fileStorage,
      passwordHasher: hasher,
      accountRepository,
    });
    const app = createApp(container);
    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    closeServer = () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );

    const { port } = server.address() as AddressInfo;
    const accessToken = container.tokenService.signAccessToken({
      sub: 'usr_1',
      email: 'elena@example.org',
    });
    return { baseUrl: `http://127.0.0.1:${port}`, accessToken, fileStorage };
  }

  it('requires authentication and supports settings, ui-preferences, privacy, change-password, export, and delete', async () => {
    const { baseUrl, accessToken, fileStorage } = await startServer();

    const unauth = await fetch(`${baseUrl}/api/account/settings`);
    expect(unauth.status).toBe(401);

    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };

    const settingsRes = await fetch(`${baseUrl}/api/account/settings`, {
      headers: authHeaders,
    });
    expect(settingsRes.status).toBe(200);

    const prefRes = await fetch(`${baseUrl}/api/account/ui-preferences`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ preferredLocale: 'fr', preferredTheme: 'dark' }),
    });
    expect(prefRes.status).toBe(200);
    expect(await prefRes.json()).toEqual({
      data: { preferredLocale: 'fr', preferredTheme: 'dark' },
    });

    const privRes = await fetch(`${baseUrl}/api/account/privacy`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ piiRedactionEnabled: false }),
    });
    expect(privRes.status).toBe(200);

    const pwdRes = await fetch(`${baseUrl}/api/account/change-password`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        currentPassword: 'CurrentPass123!',
        newPassword: 'UpdatedPassword123!',
      }),
    });
    expect(pwdRes.status).toBe(200);

    const exportRes = await fetch(`${baseUrl}/api/account/export`, {
      headers: authHeaders,
    });
    expect(exportRes.status).toBe(200);
    const exportBody = (await exportRes.json()) as {
      data: { user: { email: string } };
    };
    expect(exportBody.data.user.email).toBe('elena@example.org');

    const badDelete = await fetch(`${baseUrl}/api/account`, {
      method: 'DELETE',
      headers: authHeaders,
      body: JSON.stringify({ confirmation: 'NOPE' }),
    });
    expect(badDelete.status).toBe(400);
    const badDeleteBody = (await badDelete.json()) as {
      error: { code: string };
    };
    expect(badDeleteBody.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const deleteRes = await fetch(`${baseUrl}/api/account`, {
      method: 'DELETE',
      headers: authHeaders,
      body: JSON.stringify({ confirmation: 'DELETE' }),
    });
    expect(deleteRes.status).toBe(200);
    expect(fileStorage.delete).toHaveBeenCalledWith('resumes/u1/file.pdf');
  });
});
