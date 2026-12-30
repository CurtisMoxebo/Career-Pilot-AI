import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../config/index.js';
import { createPrismaClient } from '../database/prisma.js';
import {
  ConsoleEmailService,
  createDailyRotatingFileWriter,
  DatabaseTaskQueue,
  GeminiAIProvider,
  GitHubOAuthProvider,
  GoogleOAuthProvider,
  LocalPrivateFileStorage,
  MariaDbJobSearchProvider,
  MockAIProvider,
  ScryptPasswordHasher,
  StructuredLogger,
  TxtResumeParser,
} from '../integrations/adapters/index.js';
import type {
  IAIProvider,
  IEmailService,
  IFileStorage,
  IJobSearchProvider,
  ILogger,
  IPasswordHasher,
  ITaskQueue,
} from '../integrations/interfaces/index.js';
import {
  JobSourceRegistry,
  OAuthProviderRegistry,
  ResumeParserRegistry,
} from '../integrations/registries/index.js';
import {
  PrismaAccountRepository,
  type IAccountRepository,
} from '../modules/account/account.repository.js';
import { AccountService } from '../modules/account/account.service.js';
import {
  PrismaAuthRepository,
  type IAuthRepository,
} from '../modules/auth/auth.repository.js';
import { AuthService } from '../modules/auth/auth.service.js';
import { TokenService } from '../modules/auth/token.service.js';
import {
  PrismaProfileRepository,
  type IProfileRepository,
} from '../modules/profile/profile.repository.js';
import { ProfileService } from '../modules/profile/profile.service.js';

export interface AppContainer {
  readonly config: AppConfig;
  readonly prisma: PrismaClient;
  readonly logger: ILogger;
  readonly aiProvider: IAIProvider;
  readonly fileStorage: IFileStorage;
  readonly emailService: IEmailService;
  readonly taskQueue: ITaskQueue;
  readonly passwordHasher: IPasswordHasher;
  readonly jobSearchProvider: IJobSearchProvider;
  readonly resumeParserRegistry: ResumeParserRegistry;
  readonly jobSourceRegistry: JobSourceRegistry;
  readonly oauthProviderRegistry: OAuthProviderRegistry;
  readonly tokenService: TokenService;
  readonly authRepository: IAuthRepository;
  readonly authService: AuthService;
  readonly accountRepository: IAccountRepository;
  readonly accountService: AccountService;
  readonly profileRepository: IProfileRepository;
  readonly profileService: ProfileService;
}

export type ContainerOverrides = Partial<Omit<AppContainer, 'config'>>;

function resolveAIProvider(config: AppConfig): IAIProvider {
  if (config.ai.provider === 'mock') {
    return new MockAIProvider();
  }
  return new GeminiAIProvider({
    apiKey: config.ai.geminiApiKey ?? '',
    modelName: config.ai.geminiModel,
    timeoutMs: config.ai.timeoutMs,
    maxRetries: config.ai.maxRetries,
  });
}

export function createContainer(
  config: AppConfig,
  overrides: ContainerOverrides = {},
): AppContainer {
  const logWriter = config.logging.dir
    ? (() => {
        const fileWriter = createDailyRotatingFileWriter({
          logDir: config.logging.dir,
          retentionDays: config.logging.retentionDays,
        });
        return (line: string) => {
          process.stdout.write(`${line}\n`);
          fileWriter(line);
        };
      })()
    : undefined;

  const logger =
    overrides.logger ??
    new StructuredLogger({
      level: config.logging.level,
      writer: logWriter,
    });

  const prisma =
    overrides.prisma ??
    createPrismaClient({
      databaseUrl: config.database.url,
      logQueries: config.logging.level === 'debug',
    });

  const resumeParserRegistry =
    overrides.resumeParserRegistry ?? new ResumeParserRegistry();
  if (!overrides.resumeParserRegistry) {
    resumeParserRegistry.register(new TxtResumeParser());
  }

  const jobSourceRegistry =
    overrides.jobSourceRegistry ?? new JobSourceRegistry();

  const oauthProviderRegistry =
    overrides.oauthProviderRegistry ?? new OAuthProviderRegistry();
  if (!overrides.oauthProviderRegistry) {
    if (config.oauth.google) {
      oauthProviderRegistry.register(
        new GoogleOAuthProvider(config.oauth.google),
      );
    }
    if (config.oauth.github) {
      oauthProviderRegistry.register(
        new GitHubOAuthProvider(config.oauth.github),
      );
    }
  }

  const passwordHasher = overrides.passwordHasher ?? new ScryptPasswordHasher();
  const tokenService =
    overrides.tokenService ??
    new TokenService({
      accessSecret: config.auth.jwtAccessSecret,
      accessTtl: config.auth.jwtAccessTtl,
      refreshTtl: config.auth.jwtRefreshTtl,
    });
  const authRepository =
    overrides.authRepository ?? new PrismaAuthRepository(prisma);
  const emailService =
    overrides.emailService ?? new ConsoleEmailService(logger);
  const authService =
    overrides.authService ??
    new AuthService(
      authRepository,
      passwordHasher,
      tokenService,
      logger,
      oauthProviderRegistry,
      emailService,
      config.appBaseUrl,
    );

  const fileStorage =
    overrides.fileStorage ??
    new LocalPrivateFileStorage(config.storage.privateUploadDir);
  const accountRepository =
    overrides.accountRepository ?? new PrismaAccountRepository(prisma);
  const accountService =
    overrides.accountService ??
    new AccountService(accountRepository, passwordHasher, fileStorage, logger);

  const profileRepository =
    overrides.profileRepository ?? new PrismaProfileRepository(prisma);
  const profileService =
    overrides.profileService ?? new ProfileService(profileRepository, logger);

  return {
    config,
    prisma,
    logger,
    aiProvider: overrides.aiProvider ?? resolveAIProvider(config),
    fileStorage,
    emailService,
    taskQueue: overrides.taskQueue ?? new DatabaseTaskQueue(prisma),
    passwordHasher,
    jobSearchProvider:
      overrides.jobSearchProvider ?? new MariaDbJobSearchProvider(prisma),
    resumeParserRegistry,
    jobSourceRegistry,
    oauthProviderRegistry,
    tokenService,
    authRepository,
    authService,
    accountRepository,
    accountService,
    profileRepository,
    profileService,
  };
}
