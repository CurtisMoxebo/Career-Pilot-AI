import {
  ERROR_CODES,
  type CareerPreferenceDto,
  type EducationDto,
  type ExperienceDto,
  type SkillCatalogQueryDto,
  type UpdateUserSkillDto,
  type UserProfileDto,
  type UserSkillDto,
} from '@careerpilot/shared';
import type { ILogger } from '../../integrations/interfaces/index.js';
import { AppError } from '../../middleware/app-error.js';
import type {
  CareerPreferenceRecord,
  EducationRecord,
  ExperienceRecord,
  IProfileRepository,
  SkillCatalogRecord,
  UserProfileRecord,
  UserSkillRecord,
} from './profile.repository.js';

function cleanOptionalString(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function deduplicateStrings(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

export class ProfileService {
  constructor(
    private readonly profileRepo: IProfileRepository,
    private readonly logger: ILogger,
  ) {}

  async getProfile(userId: string): Promise<UserProfileRecord> {
    const existing = await this.profileRepo.getProfile(userId);
    if (existing) return existing;
    return {
      id: null,
      userId,
      fullName: '',
      summary: null,
      phone: null,
      location: null,
      linkedinUrl: null,
      portfolioUrl: null,
      updatedAt: null,
    };
  }

  async updateProfile(
    userId: string,
    dto: UserProfileDto,
  ): Promise<UserProfileRecord> {
    const updated = await this.profileRepo.upsertProfile(userId, {
      fullName: dto.fullName.trim(),
      summary: cleanOptionalString(dto.summary),
      phone: cleanOptionalString(dto.phone),
      location: cleanOptionalString(dto.location),
      linkedinUrl: cleanOptionalString(dto.linkedinUrl),
      portfolioUrl: cleanOptionalString(dto.portfolioUrl),
    });
    this.logger.info('User profile updated', { userId });
    return updated;
  }

  async listExperiences(userId: string): Promise<readonly ExperienceRecord[]> {
    return this.profileRepo.listExperiences(userId);
  }

  async createExperience(
    userId: string,
    dto: ExperienceDto,
  ): Promise<ExperienceRecord> {
    const created = await this.profileRepo.createExperience(userId, {
      company: dto.company.trim(),
      title: dto.title.trim(),
      location: cleanOptionalString(dto.location),
      startDate: new Date(dto.startDate),
      endDate: dto.isCurrent || !dto.endDate ? null : new Date(dto.endDate),
      isCurrent: dto.isCurrent,
      description: cleanOptionalString(dto.description),
    });
    this.logger.info('Experience created', { userId, experienceId: created.id });
    return created;
  }

  async updateExperience(
    userId: string,
    experienceId: string,
    dto: ExperienceDto,
  ): Promise<ExperienceRecord> {
    const updated = await this.profileRepo.updateExperience(
      userId,
      experienceId,
      {
        company: dto.company.trim(),
        title: dto.title.trim(),
        location: cleanOptionalString(dto.location),
        startDate: new Date(dto.startDate),
        endDate: dto.isCurrent || !dto.endDate ? null : new Date(dto.endDate),
        isCurrent: dto.isCurrent,
        description: cleanOptionalString(dto.description),
      },
    );
    if (!updated) {
      throw AppError.notFound(
        ERROR_CODES.PROFILE_EXPERIENCE_NOT_FOUND,
        'Experience entry not found',
      );
    }
    this.logger.info('Experience updated', { userId, experienceId });
    return updated;
  }

  async deleteExperience(
    userId: string,
    experienceId: string,
  ): Promise<{ readonly deleted: true; readonly id: string }> {
    const deleted = await this.profileRepo.deleteExperience(
      userId,
      experienceId,
    );
    if (!deleted) {
      throw AppError.notFound(
        ERROR_CODES.PROFILE_EXPERIENCE_NOT_FOUND,
        'Experience entry not found',
      );
    }
    this.logger.info('Experience deleted', { userId, experienceId });
    return { deleted: true, id: experienceId };
  }

  async listEducations(userId: string): Promise<readonly EducationRecord[]> {
    return this.profileRepo.listEducations(userId);
  }

  async createEducation(
    userId: string,
    dto: EducationDto,
  ): Promise<EducationRecord> {
    const created = await this.profileRepo.createEducation(userId, {
      institution: dto.institution.trim(),
      degree: dto.degree.trim(),
      fieldOfStudy: cleanOptionalString(dto.fieldOfStudy),
      startDate: dto.startDate ? new Date(dto.startDate) : null,
      endDate: dto.endDate ? new Date(dto.endDate) : null,
      description: cleanOptionalString(dto.description),
    });
    this.logger.info('Education created', { userId, educationId: created.id });
    return created;
  }

  async updateEducation(
    userId: string,
    educationId: string,
    dto: EducationDto,
  ): Promise<EducationRecord> {
    const updated = await this.profileRepo.updateEducation(
      userId,
      educationId,
      {
        institution: dto.institution.trim(),
        degree: dto.degree.trim(),
        fieldOfStudy: cleanOptionalString(dto.fieldOfStudy),
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        description: cleanOptionalString(dto.description),
      },
    );
    if (!updated) {
      throw AppError.notFound(
        ERROR_CODES.PROFILE_EDUCATION_NOT_FOUND,
        'Education entry not found',
      );
    }
    this.logger.info('Education updated', { userId, educationId });
    return updated;
  }

  async deleteEducation(
    userId: string,
    educationId: string,
  ): Promise<{ readonly deleted: true; readonly id: string }> {
    const deleted = await this.profileRepo.deleteEducation(userId, educationId);
    if (!deleted) {
      throw AppError.notFound(
        ERROR_CODES.PROFILE_EDUCATION_NOT_FOUND,
        'Education entry not found',
      );
    }
    this.logger.info('Education deleted', { userId, educationId });
    return { deleted: true, id: educationId };
  }

  async searchSkillCatalog(
    query: SkillCatalogQueryDto,
  ): Promise<readonly SkillCatalogRecord[]> {
    return this.profileRepo.searchSkillCatalog(query.q, query.limit);
  }

  async listSkills(userId: string): Promise<readonly UserSkillRecord[]> {
    return this.profileRepo.listUserSkills(userId);
  }

  async addSkill(userId: string, dto: UserSkillDto): Promise<UserSkillRecord> {
    const result = await this.profileRepo.addUserSkill(userId, {
      skillName: dto.skillName.trim(),
      category: cleanOptionalString(dto.category),
      proficiencyLevel: dto.proficiencyLevel,
      evidence: cleanOptionalString(dto.evidence),
    });
    if (result.status === 'duplicate') {
      throw AppError.conflict(
        ERROR_CODES.PROFILE_SKILL_ALREADY_EXISTS,
        'Skill already exists on your profile',
      );
    }
    this.logger.info('User skill added', {
      userId,
      userSkillId: result.skill.id,
      normalizedName: result.skill.normalizedName,
    });
    return result.skill;
  }

  async updateSkill(
    userId: string,
    userSkillId: string,
    dto: UpdateUserSkillDto,
  ): Promise<UserSkillRecord> {
    const updated = await this.profileRepo.updateUserSkill(
      userId,
      userSkillId,
      {
        proficiencyLevel: dto.proficiencyLevel,
        evidence: cleanOptionalString(dto.evidence),
      },
    );
    if (!updated) {
      throw AppError.notFound(
        ERROR_CODES.PROFILE_SKILL_NOT_FOUND,
        'Skill entry not found',
      );
    }
    this.logger.info('User skill updated', { userId, userSkillId });
    return updated;
  }

  async deleteSkill(
    userId: string,
    userSkillId: string,
  ): Promise<{ readonly deleted: true; readonly id: string }> {
    const deleted = await this.profileRepo.deleteUserSkill(userId, userSkillId);
    if (!deleted) {
      throw AppError.notFound(
        ERROR_CODES.PROFILE_SKILL_NOT_FOUND,
        'Skill entry not found',
      );
    }
    this.logger.info('User skill deleted', { userId, userSkillId });
    return { deleted: true, id: userSkillId };
  }

  async getPreferences(userId: string): Promise<CareerPreferenceRecord> {
    const existing = await this.profileRepo.getCareerPreference(userId);
    if (existing) return existing;
    return {
      id: null,
      userId,
      targetRoles: [],
      preferredLocations: [],
      workMode: null,
      seniorityLevel: null,
      searchSettings: {},
      updatedAt: null,
    };
  }

  async updatePreferences(
    userId: string,
    dto: CareerPreferenceDto,
  ): Promise<CareerPreferenceRecord> {
    const updated = await this.profileRepo.upsertCareerPreference(userId, {
      targetRoles: deduplicateStrings(dto.targetRoles),
      preferredLocations: deduplicateStrings(dto.preferredLocations),
      workMode: dto.workMode ?? null,
      seniorityLevel: dto.seniorityLevel ?? null,
      searchSettings: dto.searchSettings ?? {},
    });
    this.logger.info('Career preferences updated', { userId });
    return updated;
  }
}
