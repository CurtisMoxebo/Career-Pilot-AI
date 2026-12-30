import { ERROR_CODES } from '@careerpilot/shared';
import { describe, expect, it, vi } from 'vitest';
import { normalizeSkillName } from '../../../database/prisma.js';
import type { ILogger } from '../../../integrations/interfaces/index.js';
import type {
  AddUserSkillInput,
  AddUserSkillResult,
  CareerPreferenceRecord,
  EducationRecord,
  EducationWriteInput,
  ExperienceRecord,
  ExperienceWriteInput,
  IProfileRepository,
  SkillCatalogRecord,
  UpsertCareerPreferenceInput,
  UpsertProfileInput,
  UserProfileRecord,
  UserSkillRecord,
} from '../profile.repository.js';
import { ProfileService } from '../profile.service.js';

function createInMemoryProfileRepo(): IProfileRepository {
  const profiles = new Map<string, UserProfileRecord>();
  const experiences = new Map<string, ExperienceRecord>();
  const educations = new Map<string, EducationRecord>();
  const catalog = new Map<string, SkillCatalogRecord>([
    [
      'typescript',
      {
        id: 'skill_ts',
        name: 'TypeScript',
        normalizedName: 'typescript',
        category: 'language',
      },
    ],
  ]);
  const userSkills = new Map<string, UserSkillRecord>();
  const preferences = new Map<string, CareerPreferenceRecord>();
  let seq = 1;

  return {
    async getProfile(userId) {
      return profiles.get(userId) ?? null;
    },
    async upsertProfile(userId, input: UpsertProfileInput) {
      const record: UserProfileRecord = {
        id: profiles.get(userId)?.id ?? `prof_${seq++}`,
        userId,
        ...input,
        updatedAt: new Date().toISOString(),
      };
      profiles.set(userId, record);
      return record;
    },
    async listExperiences(userId) {
      return [...experiences.values()].filter((e) => e.userId === userId);
    },
    async createExperience(userId, input: ExperienceWriteInput) {
      const now = new Date().toISOString();
      const record: ExperienceRecord = {
        id: `exp_${seq++}`,
        userId,
        company: input.company,
        title: input.title,
        location: input.location,
        startDate: input.startDate.toISOString(),
        endDate: input.endDate ? input.endDate.toISOString() : null,
        isCurrent: input.isCurrent,
        description: input.description,
        createdAt: now,
        updatedAt: now,
      };
      experiences.set(record.id, record);
      return record;
    },
    async updateExperience(userId, id, input) {
      const existing = experiences.get(id);
      if (!existing || existing.userId !== userId) return null;
      const updated: ExperienceRecord = {
        ...existing,
        company: input.company,
        title: input.title,
        location: input.location,
        startDate: input.startDate.toISOString(),
        endDate: input.endDate ? input.endDate.toISOString() : null,
        isCurrent: input.isCurrent,
        description: input.description,
        updatedAt: new Date().toISOString(),
      };
      experiences.set(id, updated);
      return updated;
    },
    async deleteExperience(userId, id) {
      const existing = experiences.get(id);
      if (!existing || existing.userId !== userId) return false;
      return experiences.delete(id);
    },
    async listEducations(userId) {
      return [...educations.values()].filter((e) => e.userId === userId);
    },
    async createEducation(userId, input: EducationWriteInput) {
      const now = new Date().toISOString();
      const record: EducationRecord = {
        id: `edu_${seq++}`,
        userId,
        institution: input.institution,
        degree: input.degree,
        fieldOfStudy: input.fieldOfStudy,
        startDate: input.startDate ? input.startDate.toISOString() : null,
        endDate: input.endDate ? input.endDate.toISOString() : null,
        description: input.description,
        createdAt: now,
        updatedAt: now,
      };
      educations.set(record.id, record);
      return record;
    },
    async updateEducation(userId, id, input) {
      const existing = educations.get(id);
      if (!existing || existing.userId !== userId) return null;
      const updated: EducationRecord = {
        ...existing,
        institution: input.institution,
        degree: input.degree,
        fieldOfStudy: input.fieldOfStudy,
        startDate: input.startDate ? input.startDate.toISOString() : null,
        endDate: input.endDate ? input.endDate.toISOString() : null,
        description: input.description,
        updatedAt: new Date().toISOString(),
      };
      educations.set(id, updated);
      return updated;
    },
    async deleteEducation(userId, id) {
      const existing = educations.get(id);
      if (!existing || existing.userId !== userId) return false;
      return educations.delete(id);
    },
    async searchSkillCatalog(query, limit) {
      const norm = normalizeSkillName(query);
      return [...catalog.values()]
        .filter((s) => !norm || s.normalizedName.includes(norm))
        .slice(0, limit);
    },
    async listUserSkills(userId) {
      return [...userSkills.values()].filter((s) => s.userId === userId);
    },
    async addUserSkill(
      userId,
      input: AddUserSkillInput,
    ): Promise<AddUserSkillResult> {
      const norm = normalizeSkillName(input.skillName);
      let skill = catalog.get(norm);
      if (!skill) {
        skill = {
          id: `skill_${seq++}`,
          name: input.skillName,
          normalizedName: norm,
          category: input.category,
        };
        catalog.set(norm, skill);
      }
      const dup = [...userSkills.values()].find(
        (s) => s.userId === userId && s.skillId === skill.id,
      );
      if (dup) return { status: 'duplicate' };
      const now = new Date().toISOString();
      const record: UserSkillRecord = {
        id: `usk_${seq++}`,
        userId,
        skillId: skill.id,
        skillName: skill.name,
        normalizedName: skill.normalizedName,
        category: skill.category,
        proficiencyLevel: input.proficiencyLevel,
        evidence: input.evidence,
        createdAt: now,
        updatedAt: now,
      };
      userSkills.set(record.id, record);
      return { status: 'created', skill: record };
    },
    async updateUserSkill(userId, id, input) {
      const existing = userSkills.get(id);
      if (!existing || existing.userId !== userId) return null;
      const updated: UserSkillRecord = {
        ...existing,
        proficiencyLevel: input.proficiencyLevel,
        evidence: input.evidence,
        updatedAt: new Date().toISOString(),
      };
      userSkills.set(id, updated);
      return updated;
    },
    async deleteUserSkill(userId, id) {
      const existing = userSkills.get(id);
      if (!existing || existing.userId !== userId) return false;
      return userSkills.delete(id);
    },
    async getCareerPreference(userId) {
      return preferences.get(userId) ?? null;
    },
    async upsertCareerPreference(userId, input: UpsertCareerPreferenceInput) {
      const record: CareerPreferenceRecord = {
        id: preferences.get(userId)?.id ?? `pref_${seq++}`,
        userId,
        ...input,
        updatedAt: new Date().toISOString(),
      };
      preferences.set(userId, record);
      return record;
    },
  };
}

function createLogger(): ILogger {
  return {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

describe('ProfileService', () => {
  it('returns default empty profile & preferences before save, then persists updates cleanly', async () => {
    const service = new ProfileService(createInMemoryProfileRepo(), createLogger());

    const initialProfile = await service.getProfile('user_1');
    expect(initialProfile.fullName).toBe('');
    expect(initialProfile.id).toBeNull();

    const savedProfile = await service.updateProfile('user_1', {
      fullName: '  Elena Rostova  ',
      summary: 'Staff Engineer',
      phone: ' ',
      location: 'Montreal, QC',
      linkedinUrl: 'https://linkedin.com/in/elena',
      portfolioUrl: '',
    });
    expect(savedProfile.fullName).toBe('Elena Rostova');
    expect(savedProfile.phone).toBeNull();
    expect(savedProfile.portfolioUrl).toBeNull();
    expect((await service.getProfile('user_1')).location).toBe('Montreal, QC');

    const initialPrefs = await service.getPreferences('user_1');
    expect(initialPrefs.targetRoles).toEqual([]);
    expect(initialPrefs.workMode).toBeNull();

    const savedPrefs = await service.updatePreferences('user_1', {
      targetRoles: ['Staff Engineer', 'staff engineer', 'Frontend Architect'],
      preferredLocations: ['Montreal', 'montreal', 'Remote'],
      workMode: 'remote',
      seniorityLevel: 'staff',
      searchSettings: { includeRemoteWorldwide: true, currency: 'CAD' },
    });
    expect(savedPrefs.targetRoles).toEqual([
      'Staff Engineer',
      'Frontend Architect',
    ]);
    expect(savedPrefs.preferredLocations).toEqual(['Montreal', 'Remote']);
    expect((await service.getPreferences('user_1')).workMode).toBe('remote');
  });

  it('manages Experience and Education CRUD with ownership isolation and isCurrent endDate clearing', async () => {
    const service = new ProfileService(createInMemoryProfileRepo(), createLogger());

    const exp = await service.createExperience('user_1', {
      company: 'Vercel',
      title: 'Senior Frontend Engineer',
      location: 'Remote',
      startDate: '2023-01-01',
      endDate: '2025-01-01',
      isCurrent: true,
      description: 'Edge caching',
    });
    expect(exp.endDate).toBeNull();
    expect(await service.listExperiences('user_1')).toHaveLength(1);

    const updatedExp = await service.updateExperience('user_1', exp.id, {
      company: 'Vercel',
      title: 'Staff Frontend Engineer',
      startDate: '2023-01-01',
      endDate: '2026-01-01',
      isCurrent: false,
    });
    expect(updatedExp.title).toBe('Staff Frontend Engineer');
    expect(updatedExp.endDate).toContain('2026-01-01');

    // Cross-user update and delete rejected with 404
    await expect(
      service.updateExperience('user_2', exp.id, {
        company: 'Hijack',
        title: 'Nope',
        startDate: '2023-01-01',
        isCurrent: true,
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.PROFILE_EXPERIENCE_NOT_FOUND,
    });
    await expect(service.deleteExperience('user_2', exp.id)).rejects.toMatchObject(
      { statusCode: 404, code: ERROR_CODES.PROFILE_EXPERIENCE_NOT_FOUND },
    );

    expect(await service.deleteExperience('user_1', exp.id)).toEqual({
      deleted: true,
      id: exp.id,
    });

    const edu = await service.createEducation('user_1', {
      institution: 'McGill University',
      degree: 'B.Eng.',
      fieldOfStudy: 'Software Engineering',
      startDate: '2015-09-01',
      endDate: '2019-05-01',
    });
    expect(await service.listEducations('user_1')).toHaveLength(1);

    const updatedEdu = await service.updateEducation('user_1', edu.id, {
      institution: 'McGill University',
      degree: 'B.Eng. Honours',
    });
    expect(updatedEdu.degree).toBe('B.Eng. Honours');
    expect(updatedEdu.startDate).toBeNull();

    await expect(
      service.updateEducation('user_2', edu.id, {
        institution: 'Other',
        degree: 'None',
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.PROFILE_EDUCATION_NOT_FOUND,
    });
    await expect(service.deleteEducation('user_2', edu.id)).rejects.toMatchObject(
      { statusCode: 404, code: ERROR_CODES.PROFILE_EDUCATION_NOT_FOUND },
    );

    expect(await service.deleteEducation('user_1', edu.id)).toEqual({
      deleted: true,
      id: edu.id,
    });
  });

  it('auto-normalizes skills against catalogue, blocks duplicates, and enforces skill ownership', async () => {
    const service = new ProfileService(createInMemoryProfileRepo(), createLogger());

    const catalog = await service.searchSkillCatalog({ q: 'type', limit: 10 });
    expect(catalog).toHaveLength(1);
    expect(catalog[0]?.normalizedName).toBe('typescript');

    const added = await service.addSkill('user_1', {
      skillName: '  TypeScript ',
      proficiencyLevel: 'expert',
      evidence: '7 years production',
    });
    expect(added.skillId).toBe('skill_ts');
    expect(await service.listSkills('user_1')).toHaveLength(1);

    await expect(
      service.addSkill('user_1', {
        skillName: 'typescript',
        proficiencyLevel: 'advanced',
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.PROFILE_SKILL_ALREADY_EXISTS,
    });

    const updated = await service.updateSkill('user_1', added.id, {
      proficiencyLevel: 'advanced',
      evidence: 'Updated evidence',
    });
    expect(updated.proficiencyLevel).toBe('advanced');

    await expect(
      service.updateSkill('user_2', added.id, {
        proficiencyLevel: 'beginner',
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.PROFILE_SKILL_NOT_FOUND,
    });
    await expect(service.deleteSkill('user_2', added.id)).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.PROFILE_SKILL_NOT_FOUND,
    });

    expect(await service.deleteSkill('user_1', added.id)).toEqual({
      deleted: true,
      id: added.id,
    });
  });
});
