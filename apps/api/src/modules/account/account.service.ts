import {
  ERROR_CODES,
  type ChangePasswordDto,
  type DeleteAccountDto,
  type Locale,
  type PrivacySettingsDto,
  type ThemeMode,
  type UiPreferencesDto,
} from '@careerpilot/shared';
import type {
  IFileStorage,
  ILogger,
  IPasswordHasher,
} from '../../integrations/interfaces/index.js';
import { AppError } from '../../middleware/app-error.js';
import type {
  AccountExportRecord,
  AccountSettingsRecord,
  IAccountRepository,
} from './account.repository.js';

export class AccountService {
  constructor(
    private readonly accountRepo: IAccountRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly fileStorage: IFileStorage,
    private readonly logger: ILogger,
  ) {}

  async getSettings(userId: string): Promise<AccountSettingsRecord> {
    const settings = await this.accountRepo.getSettings(userId);
    if (!settings) {
      throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Account not found');
    }
    return settings;
  }

  async updateUiPreferences(
    userId: string,
    dto: UiPreferencesDto,
  ): Promise<{ readonly preferredLocale: Locale | null; readonly preferredTheme: ThemeMode }> {
    const updated = await this.accountRepo.updateUiPreferences(userId, dto);
    this.logger.info('Updated user UI preferences', { userId });
    return updated;
  }

  async updatePrivacySettings(
    userId: string,
    dto: PrivacySettingsDto,
  ): Promise<{ readonly piiRedactionEnabled: boolean }> {
    const updated = await this.accountRepo.updatePrivacySettings(
      userId,
      dto.piiRedactionEnabled,
    );
    this.logger.info('Updated Law 25 privacy settings', {
      userId,
      piiRedactionEnabled: updated.piiRedactionEnabled,
    });
    return updated;
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ readonly updated: true }> {
    const record = await this.accountRepo.findPasswordHash(userId);
    if (!record || !record.passwordHash) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_INVALID_CREDENTIALS,
        'Current password is invalid',
      );
    }

    const matches = await this.passwordHasher.verify(
      dto.currentPassword,
      record.passwordHash,
    );
    if (!matches) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_INVALID_CREDENTIALS,
        'Current password is invalid',
      );
    }

    const nextHash = await this.passwordHasher.hash(dto.newPassword);
    await this.accountRepo.updatePasswordAndRevokeSessions(userId, nextHash);
    this.logger.info('User password changed', { userId });
    return { updated: true };
  }

  async exportAccountData(userId: string): Promise<AccountExportRecord> {
    const exported = await this.accountRepo.exportUserData(userId);
    if (!exported) {
      throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Account not found');
    }
    this.logger.info('Exported user account data (Law 25)', { userId });
    return exported;
  }

  async deleteAccount(
    userId: string,
    _dto: DeleteAccountDto,
  ): Promise<{ readonly deleted: true }> {
    const storageKeys = await this.accountRepo.listUserStorageKeys(userId);
    for (const key of storageKeys) {
      try {
        await this.fileStorage.delete(key);
      } catch (error) {
        this.logger.warn('Failed to delete private file during account deletion', {
          userId,
          storageKey: key,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    await this.accountRepo.deleteUserAccount(userId);
    this.logger.info('Deleted user account and private files (Law 25)', {
      userId,
      deletedFilesCount: storageKeys.length,
    });
    return { deleted: true };
  }
}
