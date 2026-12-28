import type { Locale, MatchWeights } from '@careerpilot/shared';
import { envSchema } from './env.schema.js';

export interface AppConfig {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly port: number;
  readonly appBaseUrl: string;
  readonly apiBaseUrl: string;
  readonly database: {
    readonly url: string;
    readonly testUrl?: string;
  };
  readonly auth: {
    readonly jwtAccessSecret: string;
    readonly jwtAccessTtl: string;
    readonly jwtRefreshSecret: string;
    readonly jwtRefreshTtl: string;
    readonly passwordHasher: 'argon2' | 'bcrypt';
  };
  readonly oauth: {
    readonly google?: {
      readonly clientId: string;
      readonly clientSecret: string;
      readonly callbackUrl: string;
    };
    readonly github?: {
      readonly clientId: string;
      readonly clientSecret: string;
      readonly callbackUrl: string;
    };
  };
  readonly ai: {
    readonly provider: 'gemini' | 'mock';
    readonly geminiApiKey?: string;
    readonly geminiModel: string;
    readonly timeoutMs: number;
    readonly maxRetries: number;
  };
  readonly storage: {
    readonly provider: 'local' | 's3';
    readonly privateUploadDir: string;
    readonly maxResumeSizeBytes: number;
  };
  readonly email: {
    readonly provider: 'console' | 'smtp';
  };
  readonly taskQueue: {
    readonly provider: 'database' | 'bullmq';
  };
  readonly matchWeights: MatchWeights;
  readonly i18n: {
    readonly defaultLocale: Locale;
  };
  readonly docs: {
    readonly enabled: boolean;
  };
  readonly logging: {
    readonly level: 'debug' | 'info' | 'warn' | 'error';
    readonly format: 'pretty' | 'json';
    readonly dir?: string;
    readonly retentionDays: number;
  };
}

export function loadConfig(
  rawEnv: Record<string, string | undefined> = process.env,
): AppConfig {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  const env = parsed.data;

  return {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    appBaseUrl: env.APP_BASE_URL,
    apiBaseUrl: env.API_BASE_URL,
    database: {
      url: env.DATABASE_URL,
      testUrl: env.TEST_DATABASE_URL,
    },
    auth: {
      jwtAccessSecret: env.JWT_ACCESS_SECRET,
      jwtAccessTtl: env.JWT_ACCESS_TTL,
      jwtRefreshSecret: env.JWT_REFRESH_SECRET,
      jwtRefreshTtl: env.JWT_REFRESH_TTL,
      passwordHasher: env.PASSWORD_HASHER,
    },
    oauth: {
      google:
        env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
          ? {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
              callbackUrl:
                env.GOOGLE_CALLBACK_URL ||
                `${env.API_BASE_URL}/api/auth/oauth/google/callback`,
            }
          : undefined,
      github:
        env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
          ? {
              clientId: env.GITHUB_CLIENT_ID,
              clientSecret: env.GITHUB_CLIENT_SECRET,
              callbackUrl:
                env.GITHUB_CALLBACK_URL ||
                `${env.API_BASE_URL}/api/auth/oauth/github/callback`,
            }
          : undefined,
    },
    ai: {
      provider: env.AI_PROVIDER,
      geminiApiKey: env.GEMINI_API_KEY,
      geminiModel: env.GEMINI_MODEL,
      timeoutMs: env.AI_TIMEOUT_MS,
      maxRetries: env.AI_MAX_RETRIES,
    },
    storage: {
      provider: env.FILE_STORAGE_PROVIDER,
      privateUploadDir: env.PRIVATE_UPLOAD_DIR,
      maxResumeSizeBytes: env.MAX_RESUME_SIZE_MB * 1024 * 1024,
    },
    email: {
      provider: env.EMAIL_PROVIDER,
    },
    taskQueue: {
      provider: env.TASK_QUEUE_PROVIDER,
    },
    matchWeights: {
      technicalSkills: env.MATCH_WEIGHT_SKILLS,
      relevantExperience: env.MATCH_WEIGHT_EXPERIENCE,
      roleResponsibilities: env.MATCH_WEIGHT_RESPONSIBILITIES,
      educationQualifications: env.MATCH_WEIGHT_EDUCATION,
      locationPreferences: env.MATCH_WEIGHT_PREFERENCES,
      seniorityFit: env.MATCH_WEIGHT_SENIORITY,
    },
    i18n: {
      defaultLocale: env.DEFAULT_LOCALE,
    },
    docs: {
      enabled:
        env.ENABLE_API_DOCS !== undefined
          ? env.ENABLE_API_DOCS === 'true'
          : env.NODE_ENV !== 'production',
    },
    logging: {
      level: env.LOG_LEVEL,
      format: env.LOG_FORMAT,
      dir: env.LOG_DIR,
      retentionDays: env.LOG_RETENTION_DAYS,
    },
  };
}
