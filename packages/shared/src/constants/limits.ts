export const PAGINATION_DEFAULTS = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

export const UPLOAD_LIMITS = {
  MAX_RESUME_SIZE_MB: 10,
  MAX_RESUME_SIZE_BYTES: 10 * 1024 * 1024,
  ALLOWED_RESUME_MIME_TYPES: [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
  ] as const,
  ALLOWED_RESUME_EXTENSIONS: ['.pdf', '.docx', '.txt'] as const,
} as const;

export const DEFAULT_MATCH_WEIGHTS = {
  technicalSkills: 35,
  relevantExperience: 25,
  roleResponsibilities: 15,
  educationQualifications: 10,
  locationPreferences: 10,
  seniorityFit: 5,
} as const;

export type MatchWeights = {
  readonly [K in keyof typeof DEFAULT_MATCH_WEIGHTS]: number;
};

export const AUTH_LIMITS = {
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_MAX_LENGTH: 128,
  PASSWORD_RESET_TOKEN_TTL_MINUTES: 15,
} as const;

export const RATE_LIMIT_DEFAULTS = {
  AUTH_WINDOW_MS: 15 * 60 * 1000,
  AUTH_MAX_REQUESTS: 20,
  AI_WINDOW_MS: 60 * 60 * 1000,
  AI_MAX_REQUESTS: 30,
} as const;
