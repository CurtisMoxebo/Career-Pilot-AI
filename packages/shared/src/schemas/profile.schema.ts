import { z } from 'zod';
import {
  PROFILE_LIMITS,
  SENIORITY_LEVELS,
  SKILL_PROFICIENCY_LEVELS,
  SUPPORTED_LOCALES,
  WORK_MODES,
} from '../constants/index.js';

const isoDateStringSchema = z
  .string()
  .trim()
  .min(4)
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'Invalid ISO date string',
  });

const optionalNullableUrlSchema = z
  .union([
    z.string().trim().max(PROFILE_LIMITS.URL_MAX).url(),
    z.literal(''),
    z.null(),
  ])
  .optional();

export const userProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(PROFILE_LIMITS.FULL_NAME_MAX),
  summary: z.string().trim().max(PROFILE_LIMITS.SUMMARY_MAX).nullable().optional(),
  phone: z.string().trim().max(PROFILE_LIMITS.PHONE_MAX).nullable().optional(),
  location: z.string().trim().max(PROFILE_LIMITS.LOCATION_MAX).nullable().optional(),
  linkedinUrl: optionalNullableUrlSchema,
  portfolioUrl: optionalNullableUrlSchema,
});

export type UserProfileDto = z.infer<typeof userProfileSchema>;

export const experienceSchema = z
  .object({
    company: z.string().trim().min(1).max(PROFILE_LIMITS.COMPANY_MAX),
    title: z.string().trim().min(1).max(PROFILE_LIMITS.TITLE_MAX),
    location: z.string().trim().max(PROFILE_LIMITS.LOCATION_MAX).nullable().optional(),
    startDate: isoDateStringSchema,
    endDate: isoDateStringSchema.nullable().optional(),
    isCurrent: z.boolean().default(false),
    description: z
      .string()
      .trim()
      .max(PROFILE_LIMITS.DESCRIPTION_MAX)
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      if (data.isCurrent || !data.endDate) return true;
      return Date.parse(data.endDate) >= Date.parse(data.startDate);
    },
    {
      message: 'End date must be on or after start date',
      path: ['endDate'],
    },
  );

export type ExperienceDto = z.infer<typeof experienceSchema>;

export const educationSchema = z
  .object({
    institution: z.string().trim().min(1).max(PROFILE_LIMITS.INSTITUTION_MAX),
    degree: z.string().trim().min(1).max(PROFILE_LIMITS.DEGREE_MAX),
    fieldOfStudy: z
      .string()
      .trim()
      .max(PROFILE_LIMITS.FIELD_OF_STUDY_MAX)
      .nullable()
      .optional(),
    startDate: isoDateStringSchema.nullable().optional(),
    endDate: isoDateStringSchema.nullable().optional(),
    description: z
      .string()
      .trim()
      .max(PROFILE_LIMITS.DESCRIPTION_MAX)
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true;
      return Date.parse(data.endDate) >= Date.parse(data.startDate);
    },
    {
      message: 'End date must be on or after start date',
      path: ['endDate'],
    },
  );

export type EducationDto = z.infer<typeof educationSchema>;

export const searchSettingsSchema = z
  .object({
    includeRemoteWorldwide: z.boolean().optional(),
    minSalary: z.number().int().min(0).nullable().optional(),
    maxSalary: z.number().int().min(0).nullable().optional(),
    currency: z.string().trim().min(3).max(8).optional(),
    excludedCompanies: z
      .array(z.string().trim().min(1).max(PROFILE_LIMITS.TARGET_ITEM_MAX_LENGTH))
      .max(PROFILE_LIMITS.MAX_EXCLUDED_COMPANIES)
      .optional(),
    aiOutputLocale: z.enum(SUPPORTED_LOCALES).optional(),
  })
  .refine(
    (data) => {
      if (data.minSalary == null || data.maxSalary == null) return true;
      return data.maxSalary >= data.minSalary;
    },
    {
      message: 'Maximum salary must be greater than or equal to minimum salary',
      path: ['maxSalary'],
    },
  );

export type SearchSettingsDto = z.infer<typeof searchSettingsSchema>;

export const careerPreferenceSchema = z.object({
  targetRoles: z
    .array(z.string().trim().min(1).max(PROFILE_LIMITS.TARGET_ITEM_MAX_LENGTH))
    .max(PROFILE_LIMITS.MAX_TARGET_ITEMS)
    .default([]),
  preferredLocations: z
    .array(z.string().trim().min(1).max(PROFILE_LIMITS.TARGET_ITEM_MAX_LENGTH))
    .max(PROFILE_LIMITS.MAX_TARGET_ITEMS)
    .default([]),
  workMode: z.enum(WORK_MODES).nullable().optional(),
  seniorityLevel: z.enum(SENIORITY_LEVELS).nullable().optional(),
  searchSettings: searchSettingsSchema.optional(),
});

export type CareerPreferenceDto = z.infer<typeof careerPreferenceSchema>;

export const userSkillSchema = z.object({
  skillName: z.string().trim().min(1).max(PROFILE_LIMITS.SKILL_NAME_MAX),
  category: z.string().trim().max(PROFILE_LIMITS.SKILL_CATEGORY_MAX).nullable().optional(),
  proficiencyLevel: z.enum(SKILL_PROFICIENCY_LEVELS).default('intermediate'),
  evidence: z
    .string()
    .trim()
    .max(PROFILE_LIMITS.SKILL_EVIDENCE_MAX)
    .nullable()
    .optional(),
});

export type UserSkillDto = z.infer<typeof userSkillSchema>;

export const updateUserSkillSchema = z.object({
  proficiencyLevel: z.enum(SKILL_PROFICIENCY_LEVELS),
  evidence: z
    .string()
    .trim()
    .max(PROFILE_LIMITS.SKILL_EVIDENCE_MAX)
    .nullable()
    .optional(),
});

export type UpdateUserSkillDto = z.infer<typeof updateUserSkillSchema>;

export const skillCatalogQuerySchema = z.object({
  q: z.string().trim().max(PROFILE_LIMITS.SKILL_NAME_MAX).default(''),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(PROFILE_LIMITS.SKILL_CATALOG_MAX_LIMIT)
    .default(PROFILE_LIMITS.SKILL_CATALOG_DEFAULT_LIMIT),
});

export type SkillCatalogQueryDto = z.infer<typeof skillCatalogQuerySchema>;
