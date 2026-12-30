import type {
  SearchSettingsDto,
  SeniorityLevel,
  SkillProficiencyLevel,
  WorkMode,
} from '@careerpilot/shared';
import type { Prisma, PrismaClient } from '@prisma/client';
import { normalizeSkillName } from '../../database/prisma.js';

export interface UserProfileRecord {
  readonly id: string | null;
  readonly userId: string;
  readonly fullName: string;
  readonly summary: string | null;
  readonly phone: string | null;
  readonly location: string | null;
  readonly linkedinUrl: string | null;
  readonly portfolioUrl: string | null;
  readonly updatedAt: string | null;
}

export interface UpsertProfileInput {
  readonly fullName: string;
  readonly summary: string | null;
  readonly phone: string | null;
  readonly location: string | null;
  readonly linkedinUrl: string | null;
  readonly portfolioUrl: string | null;
}

export interface ExperienceRecord {
  readonly id: string;
  readonly userId: string;
  readonly company: string;
  readonly title: string;
  readonly location: string | null;
  readonly startDate: string;
  readonly endDate: string | null;
  readonly isCurrent: boolean;
  readonly description: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ExperienceWriteInput {
  readonly company: string;
  readonly title: string;
  readonly location: string | null;
  readonly startDate: Date;
  readonly endDate: Date | null;
  readonly isCurrent: boolean;
  readonly description: string | null;
}

export interface EducationRecord {
  readonly id: string;
  readonly userId: string;
  readonly institution: string;
  readonly degree: string;
  readonly fieldOfStudy: string | null;
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly description: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface EducationWriteInput {
  readonly institution: string;
  readonly degree: string;
  readonly fieldOfStudy: string | null;
  readonly startDate: Date | null;
  readonly endDate: Date | null;
  readonly description: string | null;
}

export interface SkillCatalogRecord {
  readonly id: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly category: string | null;
}

export interface UserSkillRecord {
  readonly id: string;
  readonly userId: string;
  readonly skillId: string;
  readonly skillName: string;
  readonly normalizedName: string;
  readonly category: string | null;
  readonly proficiencyLevel: SkillProficiencyLevel;
  readonly evidence: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AddUserSkillInput {
  readonly skillName: string;
  readonly category: string | null;
  readonly proficiencyLevel: SkillProficiencyLevel;
  readonly evidence: string | null;
}

export interface UpdateUserSkillInput {
  readonly proficiencyLevel: SkillProficiencyLevel;
  readonly evidence: string | null;
}

export interface CareerPreferenceRecord {
  readonly id: string | null;
  readonly userId: string;
  readonly targetRoles: readonly string[];
  readonly preferredLocations: readonly string[];
  readonly workMode: WorkMode | null;
  readonly seniorityLevel: SeniorityLevel | null;
  readonly searchSettings: SearchSettingsDto;
  readonly updatedAt: string | null;
}

export interface UpsertCareerPreferenceInput {
  readonly targetRoles: readonly string[];
  readonly preferredLocations: readonly string[];
  readonly workMode: WorkMode | null;
  readonly seniorityLevel: SeniorityLevel | null;
  readonly searchSettings: SearchSettingsDto;
}

export type AddUserSkillResult =
  | { readonly status: 'created'; readonly skill: UserSkillRecord }
  | { readonly status: 'duplicate' };

export interface IProfileRepository {
  getProfile(userId: string): Promise<UserProfileRecord | null>;
  upsertProfile(
    userId: string,
    input: UpsertProfileInput,
  ): Promise<UserProfileRecord>;

  listExperiences(userId: string): Promise<readonly ExperienceRecord[]>;
  createExperience(
    userId: string,
    input: ExperienceWriteInput,
  ): Promise<ExperienceRecord>;
  updateExperience(
    userId: string,
    experienceId: string,
    input: ExperienceWriteInput,
  ): Promise<ExperienceRecord | null>;
  deleteExperience(userId: string, experienceId: string): Promise<boolean>;

  listEducations(userId: string): Promise<readonly EducationRecord[]>;
  createEducation(
    userId: string,
    input: EducationWriteInput,
  ): Promise<EducationRecord>;
  updateEducation(
    userId: string,
    educationId: string,
    input: EducationWriteInput,
  ): Promise<EducationRecord | null>;
  deleteEducation(userId: string, educationId: string): Promise<boolean>;

  searchSkillCatalog(
    query: string,
    limit: number,
  ): Promise<readonly SkillCatalogRecord[]>;
  listUserSkills(userId: string): Promise<readonly UserSkillRecord[]>;
  addUserSkill(
    userId: string,
    input: AddUserSkillInput,
  ): Promise<AddUserSkillResult>;
  updateUserSkill(
    userId: string,
    userSkillId: string,
    input: UpdateUserSkillInput,
  ): Promise<UserSkillRecord | null>;
  deleteUserSkill(userId: string, userSkillId: string): Promise<boolean>;

  getCareerPreference(userId: string): Promise<CareerPreferenceRecord | null>;
  upsertCareerPreference(
    userId: string,
    input: UpsertCareerPreferenceInput,
  ): Promise<CareerPreferenceRecord>;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function asSearchSettings(value: unknown): SearchSettingsDto {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  return value as SearchSettingsDto;
}

function mapExperience(row: {
  id: string;
  userId: string;
  company: string;
  title: string;
  location: string | null;
  startDate: Date;
  endDate: Date | null;
  isCurrent: boolean;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}): ExperienceRecord {
  return {
    id: row.id,
    userId: row.userId,
    company: row.company,
    title: row.title,
    location: row.location,
    startDate: row.startDate.toISOString(),
    endDate: row.endDate ? row.endDate.toISOString() : null,
    isCurrent: row.isCurrent,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapEducation(row: {
  id: string;
  userId: string;
  institution: string;
  degree: string;
  fieldOfStudy: string | null;
  startDate: Date | null;
  endDate: Date | null;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}): EducationRecord {
  return {
    id: row.id,
    userId: row.userId,
    institution: row.institution,
    degree: row.degree,
    fieldOfStudy: row.fieldOfStudy,
    startDate: row.startDate ? row.startDate.toISOString() : null,
    endDate: row.endDate ? row.endDate.toISOString() : null,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapUserSkill(row: {
  id: string;
  userId: string;
  skillId: string;
  proficiencyLevel: string;
  evidence: string | null;
  createdAt: Date;
  updatedAt: Date;
  skill: { name: string; normalizedName: string; category: string | null };
}): UserSkillRecord {
  return {
    id: row.id,
    userId: row.userId,
    skillId: row.skillId,
    skillName: row.skill.name,
    normalizedName: row.skill.normalizedName,
    category: row.skill.category,
    proficiencyLevel: row.proficiencyLevel as SkillProficiencyLevel,
    evidence: row.evidence,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class PrismaProfileRepository implements IProfileRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getProfile(userId: string): Promise<UserProfileRecord | null> {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
    });
    if (!profile) return null;
    return {
      id: profile.id,
      userId: profile.userId,
      fullName: profile.fullName,
      summary: profile.summary,
      phone: profile.phone,
      location: profile.location,
      linkedinUrl: profile.linkedinUrl,
      portfolioUrl: profile.portfolioUrl,
      updatedAt: profile.updatedAt.toISOString(),
    };
  }

  async upsertProfile(
    userId: string,
    input: UpsertProfileInput,
  ): Promise<UserProfileRecord> {
    const profile = await this.prisma.userProfile.upsert({
      where: { userId },
      create: { userId, ...input },
      update: { ...input },
    });
    return {
      id: profile.id,
      userId: profile.userId,
      fullName: profile.fullName,
      summary: profile.summary,
      phone: profile.phone,
      location: profile.location,
      linkedinUrl: profile.linkedinUrl,
      portfolioUrl: profile.portfolioUrl,
      updatedAt: profile.updatedAt.toISOString(),
    };
  }

  async listExperiences(userId: string): Promise<readonly ExperienceRecord[]> {
    const rows = await this.prisma.experience.findMany({
      where: { userId },
      orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
    });
    return rows.map(mapExperience);
  }

  async createExperience(
    userId: string,
    input: ExperienceWriteInput,
  ): Promise<ExperienceRecord> {
    const created = await this.prisma.experience.create({
      data: { userId, ...input },
    });
    return mapExperience(created);
  }

  async updateExperience(
    userId: string,
    experienceId: string,
    input: ExperienceWriteInput,
  ): Promise<ExperienceRecord | null> {
    const existing = await this.prisma.experience.findFirst({
      where: { id: experienceId, userId },
      select: { id: true },
    });
    if (!existing) return null;

    const updated = await this.prisma.experience.update({
      where: { id: existing.id },
      data: { ...input },
    });
    return mapExperience(updated);
  }

  async deleteExperience(
    userId: string,
    experienceId: string,
  ): Promise<boolean> {
    const result = await this.prisma.experience.deleteMany({
      where: { id: experienceId, userId },
    });
    return result.count > 0;
  }

  async listEducations(userId: string): Promise<readonly EducationRecord[]> {
    const rows = await this.prisma.education.findMany({
      where: { userId },
      orderBy: [{ endDate: 'desc' }, { startDate: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map(mapEducation);
  }

  async createEducation(
    userId: string,
    input: EducationWriteInput,
  ): Promise<EducationRecord> {
    const created = await this.prisma.education.create({
      data: { userId, ...input },
    });
    return mapEducation(created);
  }

  async updateEducation(
    userId: string,
    educationId: string,
    input: EducationWriteInput,
  ): Promise<EducationRecord | null> {
    const existing = await this.prisma.education.findFirst({
      where: { id: educationId, userId },
      select: { id: true },
    });
    if (!existing) return null;

    const updated = await this.prisma.education.update({
      where: { id: existing.id },
      data: { ...input },
    });
    return mapEducation(updated);
  }

  async deleteEducation(userId: string, educationId: string): Promise<boolean> {
    const result = await this.prisma.education.deleteMany({
      where: { id: educationId, userId },
    });
    return result.count > 0;
  }

  async searchSkillCatalog(
    query: string,
    limit: number,
  ): Promise<readonly SkillCatalogRecord[]> {
    const normalized = normalizeSkillName(query);
    const rows = await this.prisma.skill.findMany({
      where: normalized
        ? {
            OR: [
              { normalizedName: { contains: normalized } },
              { name: { contains: query.trim() } },
            ],
          }
        : undefined,
      orderBy: { name: 'asc' },
      take: limit,
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      normalizedName: row.normalizedName,
      category: row.category,
    }));
  }

  async listUserSkills(userId: string): Promise<readonly UserSkillRecord[]> {
    const rows = await this.prisma.userSkill.findMany({
      where: { userId },
      include: { skill: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapUserSkill);
  }

  async addUserSkill(
    userId: string,
    input: AddUserSkillInput,
  ): Promise<AddUserSkillResult> {
    const normalizedName = normalizeSkillName(input.skillName);
    const skill = await this.prisma.skill.upsert({
      where: { normalizedName },
      update: {},
      create: {
        name: input.skillName.trim(),
        normalizedName,
        category: input.category,
      },
    });

    const existing = await this.prisma.userSkill.findUnique({
      where: { userId_skillId: { userId, skillId: skill.id } },
      select: { id: true },
    });
    if (existing) {
      return { status: 'duplicate' };
    }

    const created = await this.prisma.userSkill.create({
      data: {
        userId,
        skillId: skill.id,
        proficiencyLevel: input.proficiencyLevel,
        evidence: input.evidence,
      },
      include: { skill: true },
    });
    return { status: 'created', skill: mapUserSkill(created) };
  }

  async updateUserSkill(
    userId: string,
    userSkillId: string,
    input: UpdateUserSkillInput,
  ): Promise<UserSkillRecord | null> {
    const existing = await this.prisma.userSkill.findFirst({
      where: { id: userSkillId, userId },
      select: { id: true },
    });
    if (!existing) return null;

    const updated = await this.prisma.userSkill.update({
      where: { id: existing.id },
      data: {
        proficiencyLevel: input.proficiencyLevel,
        evidence: input.evidence,
      },
      include: { skill: true },
    });
    return mapUserSkill(updated);
  }

  async deleteUserSkill(userId: string, userSkillId: string): Promise<boolean> {
    const result = await this.prisma.userSkill.deleteMany({
      where: { id: userSkillId, userId },
    });
    return result.count > 0;
  }

  async getCareerPreference(
    userId: string,
  ): Promise<CareerPreferenceRecord | null> {
    const row = await this.prisma.careerPreference.findUnique({
      where: { userId },
    });
    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      targetRoles: asStringArray(row.targetRoles),
      preferredLocations: asStringArray(row.preferredLocations),
      workMode: (row.workMode as WorkMode | null) ?? null,
      seniorityLevel: (row.seniorityLevel as SeniorityLevel | null) ?? null,
      searchSettings: asSearchSettings(row.searchSettings),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async upsertCareerPreference(
    userId: string,
    input: UpsertCareerPreferenceInput,
  ): Promise<CareerPreferenceRecord> {
    const data = {
      targetRoles: [...input.targetRoles] as Prisma.InputJsonValue,
      preferredLocations: [...input.preferredLocations] as Prisma.InputJsonValue,
      workMode: input.workMode,
      seniorityLevel: input.seniorityLevel,
      searchSettings: input.searchSettings as Prisma.InputJsonValue,
    };
    const row = await this.prisma.careerPreference.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return {
      id: row.id,
      userId: row.userId,
      targetRoles: asStringArray(row.targetRoles),
      preferredLocations: asStringArray(row.preferredLocations),
      workMode: (row.workMode as WorkMode | null) ?? null,
      seniorityLevel: (row.seniorityLevel as SeniorityLevel | null) ?? null,
      searchSettings: asSearchSettings(row.searchSettings),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
