export const SUPPORTED_LOCALES = ['en', 'fr'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export const SUPPORTED_THEMES = ['system', 'light', 'dark'] as const;
export type ThemeMode = (typeof SUPPORTED_THEMES)[number];
export const DEFAULT_THEME: ThemeMode = 'system';

export const ACCOUNT_STATUSES = ['active', 'suspended', 'deleted'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const OAUTH_PROVIDERS = ['google', 'github'] as const;
export type OAuthProviderName = (typeof OAUTH_PROVIDERS)[number];

export const WORK_MODES = ['remote', 'hybrid', 'onsite'] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const SENIORITY_LEVELS = [
  'intern',
  'junior',
  'mid',
  'senior',
  'staff',
  'lead',
  'principal',
  'manager',
] as const;
export type SeniorityLevel = (typeof SENIORITY_LEVELS)[number];

export const SKILL_PROFICIENCY_LEVELS = [
  'beginner',
  'intermediate',
  'advanced',
  'expert',
] as const;
export type SkillProficiencyLevel = (typeof SKILL_PROFICIENCY_LEVELS)[number];

export const JOB_SKILL_REQUIREMENT_LEVELS = ['required', 'preferred'] as const;
export type JobSkillRequirementLevel =
  (typeof JOB_SKILL_REQUIREMENT_LEVELS)[number];

export const APPLICATION_STAGES = [
  'interested',
  'preparing',
  'applied',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

export const RESUME_PROCESSING_STATUSES = [
  'uploaded',
  'extracting',
  'extracted',
  'extraction_failed',
  'analyzing',
  'analyzed',
  'analysis_failed',
] as const;
export type ResumeProcessingStatus = (typeof RESUME_PROCESSING_STATUSES)[number];

export const COVER_LETTER_TONES = [
  'technical_direct',
  'executive_concise',
  'warm_collaborative',
] as const;
export type CoverLetterTone = (typeof COVER_LETTER_TONES)[number];

export const NOTIFICATION_TYPES = [
  'follow_up_reminder',
  'resume_analyzed',
  'system_alert',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
