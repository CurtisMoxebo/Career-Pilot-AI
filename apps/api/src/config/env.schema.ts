import { z } from 'zod';
import {
  DEFAULT_LOCALE,
  DEFAULT_MATCH_WEIGHTS,
  SUPPORTED_LOCALES,
  UPLOAD_LIMITS,
} from '@careerpilot/shared';

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    APP_BASE_URL: z.string().url().default('http://localhost:5173'),
    API_BASE_URL: z.string().url().default('http://localhost:4000'),

    // Required secrets / connections
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    TEST_DATABASE_URL: z.string().optional(),
    JWT_ACCESS_SECRET: z
      .string()
      .min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
    JWT_ACCESS_TTL: z.string().min(2).default('15m'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
    JWT_REFRESH_TTL: z.string().min(2).default('7d'),

    // Pluggable provider selections
    PASSWORD_HASHER: z.enum(['argon2', 'bcrypt']).default('argon2'),
    AI_PROVIDER: z.enum(['gemini', 'mock']).default('gemini'),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
    AI_TIMEOUT_MS: z.coerce.number().int().min(1000).default(20000),
    AI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),

    FILE_STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
    PRIVATE_UPLOAD_DIR: z.string().min(1).default('./storage/private-resumes'),
    MAX_RESUME_SIZE_MB: z.coerce
      .number()
      .int()
      .min(1)
      .max(50)
      .default(UPLOAD_LIMITS.MAX_RESUME_SIZE_MB),

    EMAIL_PROVIDER: z.enum(['console', 'smtp']).default('console'),
    TASK_QUEUE_PROVIDER: z.enum(['database', 'bullmq']).default('database'),

    // OAuth (optional until configured)
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    GOOGLE_CALLBACK_URL: z.string().optional(),
    GITHUB_CLIENT_ID: z.string().optional(),
    GITHUB_CLIENT_SECRET: z.string().optional(),
    GITHUB_CALLBACK_URL: z.string().optional(),

    // Configurable match weights
    MATCH_WEIGHT_SKILLS: z.coerce
      .number()
      .min(0)
      .max(100)
      .default(DEFAULT_MATCH_WEIGHTS.technicalSkills),
    MATCH_WEIGHT_EXPERIENCE: z.coerce
      .number()
      .min(0)
      .max(100)
      .default(DEFAULT_MATCH_WEIGHTS.relevantExperience),
    MATCH_WEIGHT_RESPONSIBILITIES: z.coerce
      .number()
      .min(0)
      .max(100)
      .default(DEFAULT_MATCH_WEIGHTS.roleResponsibilities),
    MATCH_WEIGHT_EDUCATION: z.coerce
      .number()
      .min(0)
      .max(100)
      .default(DEFAULT_MATCH_WEIGHTS.educationQualifications),
    MATCH_WEIGHT_PREFERENCES: z.coerce
      .number()
      .min(0)
      .max(100)
      .default(DEFAULT_MATCH_WEIGHTS.locationPreferences),
    MATCH_WEIGHT_SENIORITY: z.coerce
      .number()
      .min(0)
      .max(100)
      .default(DEFAULT_MATCH_WEIGHTS.seniorityFit),

    // Localization & Logging
    DEFAULT_LOCALE: z.enum(SUPPORTED_LOCALES).default(DEFAULT_LOCALE),
    ENABLE_API_DOCS: z
      .enum(['true', 'false'])
      .optional(),
    LOG_LEVEL: z
      .enum(['debug', 'info', 'warn', 'error'])
      .default('info'),
    LOG_FORMAT: z.enum(['pretty', 'json']).default('json'),
    LOG_DIR: z.string().optional(),
    LOG_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  })
  .superRefine((data, ctx) => {
    const totalWeight =
      data.MATCH_WEIGHT_SKILLS +
      data.MATCH_WEIGHT_EXPERIENCE +
      data.MATCH_WEIGHT_RESPONSIBILITIES +
      data.MATCH_WEIGHT_EDUCATION +
      data.MATCH_WEIGHT_PREFERENCES +
      data.MATCH_WEIGHT_SENIORITY;

    if (totalWeight !== 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MATCH_WEIGHT_SKILLS'],
        message: `Match weights must sum to 100, received ${totalWeight}`,
      });
    }
  });

export type RawEnv = z.infer<typeof envSchema>;
