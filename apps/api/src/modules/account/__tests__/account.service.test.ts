import { ERROR_CODES } from '@careerpilot/shared';
import { describe, expect, it, vi } from 'vitest';
import { ScryptPasswordHasher } from '../../../integrations/adapters/index.js';
import type {
  IFileStorage,
  ILogger,
} from '../../../integrations/interfaces/index.js';
import type {
  AccountExportRecord,
  AccountSettingsRecord,
  IAccountRepository,
} from '../account.repository.js';
import { AccountService } from '../account.service.js';

function createLogger(): ILogger {
  return {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

function createMemoryAccountRepo(initialHash: string | null) {
  let passwordHash = initialHash;
  let preferredLocale: 'en' | 'fr' | null = 'en';
  let preferredTheme: 'system' | 'light' | 'dark' = 'system';
  let piiRedactionEnabled = true;
  let deleted = false;
  const storageKeys = ['resumes/u1/cv1.pdf', 'resumes/u1/cv2.pdf'];

  const repo: IAccountRepository = {
    async getSettings(userId): Promise<AccountSettingsRecord | null> {
      if (deleted || userId !== 'usr_1') return null;
      return {
        id: 'usr_1',
        email: 'elena@example.org',
        hasPassword: Boolean(passwordHash),
        preferredLocale,
        preferredTheme,
        consentVersion: 'v1.0',
        consentAcceptedAt: '2026-12-20T00:00:00.000Z',
        piiRedactionEnabled,
        connectedAccounts: [
          {
            provider: 'google',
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
    async findPasswordHash(userId) {
      if (deleted || userId !== 'usr_1') return null;
      return { passwordHash };
    },
    async updatePasswordAndRevokeSessions(_userId, nextHash) {
      passwordHash = nextHash;
    },
    async exportUserData(userId): Promise<AccountExportRecord | null> {
      if (deleted || userId !== 'usr_1') return null;
      return {
        exportedAt: '2026-12-28T00:00:00.000Z',
        user: {
          id: 'usr_1',
          email: 'elena@example.org',
          preferredLocale,
          preferredTheme,
          consentVersion: 'v1.0',
          consentAcceptedAt: '2026-12-20T00:00:00.000Z',
          piiRedactionEnabled,
          createdAt: '2026-12-20T00:00:00.000Z',
        },
        profile: { fullName: 'Elena Rostova' },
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
      return storageKeys;
    },
    async deleteUserAccount() {
      deleted = true;
    },
  };

  return { repo, isDeleted: () => deleted, getPasswordHash: () => passwordHash };
}

describe('AccountService', () => {
  it('updates UI preferences, privacy settings, verifies current password on change, exports data, and deletes files + account', async () => {
    const hasher = new ScryptPasswordHasher();
    const initialHash = await hasher.hash('OldPassword123!');
    const { repo, isDeleted, getPasswordHash } =
      createMemoryAccountRepo(initialHash);
    const deletedKeys: string[] = [];
    const fileStorage: IFileStorage = {
      providerName: 'test-storage',
      save: vi.fn(),
      read: vi.fn(),
      delete: vi.fn(async (key: string) => {
        deletedKeys.push(key);
      }),
    };

    const service = new AccountService(repo, hasher, fileStorage, createLogger());

    const settings = await service.getSettings('usr_1');
    expect(settings.connectedAccounts[0]?.provider).toBe('google');

    const prefs = await service.updateUiPreferences('usr_1', {
      preferredLocale: 'fr',
      preferredTheme: 'dark',
    });
    expect(prefs).toEqual({ preferredLocale: 'fr', preferredTheme: 'dark' });

    const privacy = await service.updatePrivacySettings('usr_1', {
      piiRedactionEnabled: false,
    });
    expect(privacy.piiRedactionEnabled).toBe(false);

    // Wrong current password rejected
    await expect(
      service.changePassword('usr_1', {
        currentPassword: 'WrongPassword123!',
        newPassword: 'BrandNewPassword123!',
      }),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: ERROR_CODES.AUTH_INVALID_CREDENTIALS,
    });

    // Correct current password updates hash
    await service.changePassword('usr_1', {
      currentPassword: 'OldPassword123!',
      newPassword: 'BrandNewPassword123!',
    });
    expect(
      await hasher.verify('BrandNewPassword123!', getPasswordHash()!),
    ).toBe(true);

    // Export data
    const exported = await service.exportAccountData('usr_1');
    expect(exported.user.email).toBe('elena@example.org');

    // Delete account removes private files and cascades DB deletion
    await service.deleteAccount('usr_1', { confirmation: 'DELETE' });
    expect(deletedKeys).toEqual(['resumes/u1/cv1.pdf', 'resumes/u1/cv2.pdf']);
    expect(isDeleted()).toBe(true);
  });
});
