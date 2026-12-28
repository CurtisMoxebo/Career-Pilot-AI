import type { Locale, OAuthProviderName, ThemeMode } from '@careerpilot/shared';
import type { PrismaClient } from '@prisma/client';

export interface ConnectedOAuthAccount {
  readonly provider: OAuthProviderName;
  readonly email: string | null;
  readonly createdAt: string;
}

export interface AccountSettingsRecord {
  readonly id: string;
  readonly email: string;
  readonly hasPassword: boolean;
  readonly preferredLocale: Locale | null;
  readonly preferredTheme: ThemeMode;
  readonly consentVersion: string | null;
  readonly consentAcceptedAt: string | null;
  readonly piiRedactionEnabled: boolean;
  readonly connectedAccounts: readonly ConnectedOAuthAccount[];
}

export interface AccountExportRecord {
  readonly exportedAt: string;
  readonly user: {
    readonly id: string;
    readonly email: string;
    readonly preferredLocale: Locale | null;
    readonly preferredTheme: ThemeMode;
    readonly consentVersion: string | null;
    readonly consentAcceptedAt: string | null;
    readonly piiRedactionEnabled: boolean;
    readonly createdAt: string;
  };
  readonly profile: unknown;
  readonly careerPreference: unknown;
  readonly oauthAccounts: readonly ConnectedOAuthAccount[];
  readonly skills: readonly unknown[];
  readonly experiences: readonly unknown[];
  readonly educations: readonly unknown[];
  readonly resumes: readonly unknown[];
  readonly savedJobs: readonly unknown[];
  readonly jobMatches: readonly unknown[];
  readonly applications: readonly unknown[];
  readonly coverLetters: readonly unknown[];
  readonly interviewSessions: readonly unknown[];
  readonly careerConversations: readonly unknown[];
  readonly notifications: readonly unknown[];
}

export interface IAccountRepository {
  getSettings(userId: string): Promise<AccountSettingsRecord | null>;
  updateUiPreferences(
    userId: string,
    input: { readonly preferredLocale?: Locale; readonly preferredTheme?: ThemeMode },
  ): Promise<{ readonly preferredLocale: Locale | null; readonly preferredTheme: ThemeMode }>;
  updatePrivacySettings(
    userId: string,
    piiRedactionEnabled: boolean,
  ): Promise<{ readonly piiRedactionEnabled: boolean }>;
  findPasswordHash(userId: string): Promise<{ readonly passwordHash: string | null } | null>;
  updatePasswordAndRevokeSessions(userId: string, passwordHash: string): Promise<void>;
  exportUserData(userId: string): Promise<AccountExportRecord | null>;
  listUserStorageKeys(userId: string): Promise<readonly string[]>;
  deleteUserAccount(userId: string): Promise<void>;
}

export class PrismaAccountRepository implements IAccountRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getSettings(userId: string): Promise<AccountSettingsRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { oauthAccounts: true },
    });
    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      hasPassword: Boolean(user.passwordHash),
      preferredLocale: user.preferredLocale as Locale | null,
      preferredTheme: user.preferredTheme as ThemeMode,
      consentVersion: user.consentVersion,
      consentAcceptedAt: user.consentAcceptedAt?.toISOString() ?? null,
      piiRedactionEnabled: user.piiRedactionEnabled,
      connectedAccounts: user.oauthAccounts.map((acc) => ({
        provider: acc.provider as OAuthProviderName,
        email: acc.email,
        createdAt: acc.createdAt.toISOString(),
      })),
    };
  }

  async updateUiPreferences(
    userId: string,
    input: { readonly preferredLocale?: Locale; readonly preferredTheme?: ThemeMode },
  ): Promise<{ readonly preferredLocale: Locale | null; readonly preferredTheme: ThemeMode }> {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.preferredLocale !== undefined
          ? { preferredLocale: input.preferredLocale }
          : {}),
        ...(input.preferredTheme !== undefined
          ? { preferredTheme: input.preferredTheme }
          : {}),
      },
      select: { preferredLocale: true, preferredTheme: true },
    });
    return {
      preferredLocale: updated.preferredLocale as Locale | null,
      preferredTheme: updated.preferredTheme as ThemeMode,
    };
  }

  async updatePrivacySettings(
    userId: string,
    piiRedactionEnabled: boolean,
  ): Promise<{ readonly piiRedactionEnabled: boolean }> {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { piiRedactionEnabled },
      select: { piiRedactionEnabled: true },
    });
    return { piiRedactionEnabled: updated.piiRedactionEnabled };
  }

  async findPasswordHash(
    userId: string,
  ): Promise<{ readonly passwordHash: string | null } | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    return user ? { passwordHash: user.passwordHash } : null;
  }

  async updatePasswordAndRevokeSessions(
    userId: string,
    passwordHash: string,
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async exportUserData(userId: string): Promise<AccountExportRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        careerPreference: true,
        oauthAccounts: true,
        skills: true,
        experiences: true,
        educations: true,
        resumes: { include: { analyses: true } },
        savedJobs: true,
        jobMatches: true,
        applications: true,
        coverLetters: true,
        interviewSessions: { include: { questions: true } },
        careerConversations: { include: { messages: true } },
        notifications: true,
      },
    });
    if (!user) return null;

    return {
      exportedAt: new Date().toISOString(),
      user: {
        id: user.id,
        email: user.email,
        preferredLocale: user.preferredLocale as Locale | null,
        preferredTheme: user.preferredTheme as ThemeMode,
        consentVersion: user.consentVersion,
        consentAcceptedAt: user.consentAcceptedAt?.toISOString() ?? null,
        piiRedactionEnabled: user.piiRedactionEnabled,
        createdAt: user.createdAt.toISOString(),
      },
      profile: user.profile,
      careerPreference: user.careerPreference,
      oauthAccounts: user.oauthAccounts.map((acc) => ({
        provider: acc.provider as OAuthProviderName,
        email: acc.email,
        createdAt: acc.createdAt.toISOString(),
      })),
      skills: user.skills,
      experiences: user.experiences,
      educations: user.educations,
      resumes: user.resumes,
      savedJobs: user.savedJobs,
      jobMatches: user.jobMatches,
      applications: user.applications,
      coverLetters: user.coverLetters,
      interviewSessions: user.interviewSessions,
      careerConversations: user.careerConversations,
      notifications: user.notifications,
    };
  }

  async listUserStorageKeys(userId: string): Promise<readonly string[]> {
    const resumes = await this.prisma.resume.findMany({
      where: { userId },
      select: { storageKey: true },
    });
    return resumes.map((r) => r.storageKey);
  }

  async deleteUserAccount(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.backgroundTask.deleteMany({ where: { userId } }),
      this.prisma.user.delete({ where: { id: userId } }),
    ]);
  }
}
