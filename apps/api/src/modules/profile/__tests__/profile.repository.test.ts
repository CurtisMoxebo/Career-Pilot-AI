import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { PrismaProfileRepository } from '../profile.repository.js';

function createMockPrisma() {
  const now = new Date('2026-01-15T10:00:00.000Z');
  const prisma = {
    userProfile: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    experience: {
      findMany: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    education: {
      findMany: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    skill: {
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
    userSkill: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    careerPreference: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  };
  return { prisma, now };
}

describe('PrismaProfileRepository', () => {
  it('reads and upserts UserProfile and CareerPreference scoped by userId', async () => {
    const { prisma, now } = createMockPrisma();
    const repo = new PrismaProfileRepository(prisma as unknown as PrismaClient);

    prisma.userProfile.findUnique.mockResolvedValueOnce(null);
    expect(await repo.getProfile('u1')).toBeNull();

    prisma.userProfile.upsert.mockResolvedValueOnce({
      id: 'p1',
      userId: 'u1',
      fullName: 'Elena Rostova',
      summary: 'Staff Engineer',
      phone: null,
      location: 'Montreal, QC',
      linkedinUrl: null,
      portfolioUrl: null,
      updatedAt: now,
    });
    const upserted = await repo.upsertProfile('u1', {
      fullName: 'Elena Rostova',
      summary: 'Staff Engineer',
      phone: null,
      location: 'Montreal, QC',
      linkedinUrl: null,
      portfolioUrl: null,
    });
    expect(upserted.fullName).toBe('Elena Rostova');

    prisma.userProfile.findUnique.mockResolvedValueOnce({
      id: 'p1',
      userId: 'u1',
      fullName: 'Elena Rostova',
      summary: 'Staff Engineer',
      phone: null,
      location: 'Montreal, QC',
      linkedinUrl: null,
      portfolioUrl: null,
      updatedAt: now,
    });
    expect((await repo.getProfile('u1'))?.id).toBe('p1');

    prisma.careerPreference.findUnique.mockResolvedValueOnce(null);
    expect(await repo.getCareerPreference('u1')).toBeNull();

    prisma.careerPreference.upsert.mockResolvedValueOnce({
      id: 'cp1',
      userId: 'u1',
      targetRoles: ['Staff Engineer'],
      preferredLocations: ['Montreal'],
      workMode: 'remote',
      seniorityLevel: 'staff',
      searchSettings: { currency: 'CAD' },
      updatedAt: now,
    });
    const pref = await repo.upsertCareerPreference('u1', {
      targetRoles: ['Staff Engineer'],
      preferredLocations: ['Montreal'],
      workMode: 'remote',
      seniorityLevel: 'staff',
      searchSettings: { currency: 'CAD' },
    });
    expect(pref.workMode).toBe('remote');

    prisma.careerPreference.findUnique.mockResolvedValueOnce({
      id: 'cp1',
      userId: 'u1',
      targetRoles: 'not-array',
      preferredLocations: ['Montreal'],
      workMode: null,
      seniorityLevel: null,
      searchSettings: ['invalid'],
      updatedAt: now,
    });
    const loadedPref = await repo.getCareerPreference('u1');
    expect(loadedPref?.targetRoles).toEqual([]);
    expect(loadedPref?.searchSettings).toEqual({});
  });

  it('scopes Experience and Education CRUD strictly by userId', async () => {
    const { prisma, now } = createMockPrisma();
    const repo = new PrismaProfileRepository(prisma as unknown as PrismaClient);

    const expRow = {
      id: 'e1',
      userId: 'u1',
      company: 'Vercel',
      title: 'Engineer',
      location: 'Remote',
      startDate: now,
      endDate: null,
      isCurrent: true,
      description: null,
      createdAt: now,
      updatedAt: now,
    };
    prisma.experience.findMany.mockResolvedValueOnce([expRow]);
    expect(await repo.listExperiences('u1')).toHaveLength(1);

    prisma.experience.create.mockResolvedValueOnce(expRow);
    expect(
      (
        await repo.createExperience('u1', {
          company: 'Vercel',
          title: 'Engineer',
          location: 'Remote',
          startDate: now,
          endDate: null,
          isCurrent: true,
          description: null,
        })
      ).id,
    ).toBe('e1');

    prisma.experience.findFirst.mockResolvedValueOnce(null);
    expect(
      await repo.updateExperience('u2', 'e1', {
        company: 'X',
        title: 'Y',
        location: null,
        startDate: now,
        endDate: now,
        isCurrent: false,
        description: null,
      }),
    ).toBeNull();

    prisma.experience.findFirst.mockResolvedValueOnce({ id: 'e1' });
    prisma.experience.update.mockResolvedValueOnce({ ...expRow, endDate: now });
    expect(
      (
        await repo.updateExperience('u1', 'e1', {
          company: 'Vercel',
          title: 'Engineer',
          location: 'Remote',
          startDate: now,
          endDate: now,
          isCurrent: false,
          description: null,
        })
      )?.endDate,
    ).toBe(now.toISOString());

    prisma.experience.deleteMany.mockResolvedValueOnce({ count: 1 });
    expect(await repo.deleteExperience('u1', 'e1')).toBe(true);
    expect(prisma.experience.deleteMany).toHaveBeenCalledWith({
      where: { id: 'e1', userId: 'u1' },
    });

    const eduRow = {
      id: 'ed1',
      userId: 'u1',
      institution: 'McGill',
      degree: 'B.Eng.',
      fieldOfStudy: 'SE',
      startDate: now,
      endDate: now,
      description: null,
      createdAt: now,
      updatedAt: now,
    };
    prisma.education.findMany.mockResolvedValueOnce([eduRow]);
    expect(await repo.listEducations('u1')).toHaveLength(1);

    prisma.education.create.mockResolvedValueOnce(eduRow);
    expect(
      (
        await repo.createEducation('u1', {
          institution: 'McGill',
          degree: 'B.Eng.',
          fieldOfStudy: 'SE',
          startDate: now,
          endDate: now,
          description: null,
        })
      ).id,
    ).toBe('ed1');

    prisma.education.findFirst.mockResolvedValueOnce(null);
    expect(
      await repo.updateEducation('u2', 'ed1', {
        institution: 'X',
        degree: 'Y',
        fieldOfStudy: null,
        startDate: null,
        endDate: null,
        description: null,
      }),
    ).toBeNull();

    prisma.education.findFirst.mockResolvedValueOnce({ id: 'ed1' });
    prisma.education.update.mockResolvedValueOnce({
      ...eduRow,
      startDate: null,
      endDate: null,
    });
    expect(
      (
        await repo.updateEducation('u1', 'ed1', {
          institution: 'McGill',
          degree: 'B.Eng.',
          fieldOfStudy: 'SE',
          startDate: null,
          endDate: null,
          description: null,
        })
      )?.startDate,
    ).toBeNull();

    prisma.education.deleteMany.mockResolvedValueOnce({ count: 0 });
    expect(await repo.deleteEducation('u2', 'ed1')).toBe(false);
  });

  it('normalizes skills, detects duplicates, searches catalog, and enforces UserSkill ownership', async () => {
    const { prisma, now } = createMockPrisma();
    const repo = new PrismaProfileRepository(prisma as unknown as PrismaClient);

    prisma.skill.findMany.mockResolvedValueOnce([
      { id: 's1', name: 'TypeScript', normalizedName: 'typescript', category: 'language' },
    ]);
    expect(await repo.searchSkillCatalog('type', 10)).toHaveLength(1);

    prisma.skill.findMany.mockResolvedValueOnce([]);
    expect(await repo.searchSkillCatalog('', 10)).toEqual([]);

    const skillRow = {
      id: 'us1',
      userId: 'u1',
      skillId: 's1',
      proficiencyLevel: 'expert',
      evidence: 'Prod',
      createdAt: now,
      updatedAt: now,
      skill: { name: 'TypeScript', normalizedName: 'typescript', category: 'language' },
    };
    prisma.userSkill.findMany.mockResolvedValueOnce([skillRow]);
    expect(await repo.listUserSkills('u1')).toHaveLength(1);

    prisma.skill.upsert.mockResolvedValueOnce({
      id: 's1',
      name: 'TypeScript',
      normalizedName: 'typescript',
      category: 'language',
    });
    prisma.userSkill.findUnique.mockResolvedValueOnce({ id: 'us1' });
    expect(
      await repo.addUserSkill('u1', {
        skillName: 'TypeScript',
        category: 'language',
        proficiencyLevel: 'expert',
        evidence: null,
      }),
    ).toEqual({ status: 'duplicate' });

    prisma.skill.upsert.mockResolvedValueOnce({
      id: 's1',
      name: 'TypeScript',
      normalizedName: 'typescript',
      category: 'language',
    });
    prisma.userSkill.findUnique.mockResolvedValueOnce(null);
    prisma.userSkill.create.mockResolvedValueOnce(skillRow);
    const created = await repo.addUserSkill('u1', {
      skillName: '  TypeScript ',
      category: 'language',
      proficiencyLevel: 'expert',
      evidence: 'Prod',
    });
    expect(created.status).toBe('created');

    prisma.userSkill.findFirst.mockResolvedValueOnce(null);
    expect(
      await repo.updateUserSkill('u2', 'us1', {
        proficiencyLevel: 'beginner',
        evidence: null,
      }),
    ).toBeNull();

    prisma.userSkill.findFirst.mockResolvedValueOnce({ id: 'us1' });
    prisma.userSkill.update.mockResolvedValueOnce({
      ...skillRow,
      proficiencyLevel: 'advanced',
    });
    expect(
      (
        await repo.updateUserSkill('u1', 'us1', {
          proficiencyLevel: 'advanced',
          evidence: 'Updated',
        })
      )?.proficiencyLevel,
    ).toBe('advanced');

    prisma.userSkill.deleteMany.mockResolvedValueOnce({ count: 1 });
    expect(await repo.deleteUserSkill('u1', 'us1')).toBe(true);
  });
});
