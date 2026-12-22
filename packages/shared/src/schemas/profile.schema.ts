import { z } from 'zod';
import {
  SENIORITY_LEVELS,
  SKILL_PROFICIENCY_LEVELS,
  WORK_MODES,
} from '../constants/index.js';

export const userProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  summary: z.string().trim().max(2000).optional(),
  phone: z.string().trim().max(40).optional(),
  location: z.string().trim().max(120).optional(),
  linkedinUrl: z.string().trim().url().optional().or(z.literal('')),
  portfolioUrl: z.string().trim().url().optional().or(z.literal('')),
});

export type UserProfileDto = z.infer<typeof userProfileSchema>;

export const careerPreferenceSchema = z.object({
  targetRoles: z.array(z.string().trim().min(1).max(100)).default([]),
  preferredLocations: z.array(z.string().trim().min(1).max(100)).default([]),
  workMode: z.enum(WORK_MODES).optional(),
  seniorityLevel: z.enum(SENIORITY_LEVELS).optional(),
});

export type CareerPreferenceDto = z.infer<typeof careerPreferenceSchema>;

export const userSkillSchema = z.object({
  skillName: z.string().trim().min(1).max(80),
  proficiencyLevel: z.enum(SKILL_PROFICIENCY_LEVELS),
  evidence: z.string().trim().max(500).optional(),
});

export type UserSkillDto = z.infer<typeof userSkillSchema>;
