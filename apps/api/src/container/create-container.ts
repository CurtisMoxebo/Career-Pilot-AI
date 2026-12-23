import type { PrismaClient } from '@prisma/client';
import type { AppConfig } from '../config/index.js';
import { createPrismaClient } from '../database/prisma.js';
import {
  ConsoleEmailService,
  createDailyRotatingFileWriter,
  DatabaseTaskQueue,
  GeminiAIProvider,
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

  return {
    config,
    prisma,
    logger,
    aiProvider: overrides.aiProvider ?? resolveAIProvider(config),
    fileStorage:
      overrides.fileStorage ??
      new LocalPrivateFileStorage(config.storage.privateUploadDir),
    emailService: overrides.emailService ?? new ConsoleEmailService(logger),
    taskQueue: overrides.taskQueue ?? new DatabaseTaskQueue(prisma),
    passwordHasher: overrides.passwordHasher ?? new ScryptPasswordHasher(),
    jobSearchProvider:
      overrides.jobSearchProvider ?? new MariaDbJobSearchProvider(prisma),
    resumeParserRegistry,
    jobSourceRegistry,
    oauthProviderRegistry,
  };
}
