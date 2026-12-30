import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '@prisma/client';
import { ERROR_CODES } from '@careerpilot/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../app.js';
import { loadConfig } from '../../../config/index.js';
import { createContainer } from '../../../container/create-container.js';
import { normalizeSkillName } from '../../../database/prisma.js';
import type { ILogger } from '../../../integrations/interfaces/index.js';
import type {
  CareerPreferenceRecord,
  EducationRecord,
  ExperienceRecord,
  IProfileRepository,
  SkillCatalogRecord,
  UserProfileRecord,
  UserSkillRecord,
} from '../profile.repository.js';

const TEST_ENV = {
  DATABASE_URL: 'mysql://user:pass@localhost:3306/careerpilot_test',
  JWT_ACCESS_SECRET: 'super-secret-access-key-1234',
  JWT_REFRESH_SECRET: 'super-secret-refresh-key-5678',
  AI_PROVIDER: 'mock',
};

function createMemoryProfileRepo(): IProfileRepository {
  const profiles = new Map<string, UserProfileRecord>();
  const experiences = new Map<string, ExperienceRecord>();
  const educations = new Map<string, EducationRecord>();
  const catalog = new Map<string, SkillCatalogRecord>([
    [
      'typescript',
      {
        id: 'sk_ts',
        name: 'TypeScript',
        normalizedName: 'typescript',
        category: 'language',
      },
    ],
  ]);
  const skills = new Map<string, UserSkillRecord>();
  const preferences = new Map<string, CareerPreferenceRecord>();
  let seq = 1;

  return {
    async getProfile(userId) {
      return profiles.get(userId) ?? null;
    },
    async upsertProfile(userId, input) {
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
    async createExperience(userId, input) {
      const now = new Date().toISOString();
      const rec: ExperienceRecord = {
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
      experiences.set(rec.id, rec);
      return rec;
    },
    async updateExperience(userId, id, input) {
      const existing = experiences.get(id);
      if (!existing || existing.userId !== userId) return null;
      const next: ExperienceRecord = {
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
      experiences.set(id, next);
      return next;
    },
    async deleteExperience(userId, id) {
      const existing = experiences.get(id);
      if (!existing || existing.userId !== userId) return false;
      return experiences.delete(id);
    },
    async listEducations(userId) {
      return [...educations.values()].filter((e) => e.userId === userId);
    },
    async createEducation(userId, input) {
      const now = new Date().toISOString();
      const rec: EducationRecord = {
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
      educations.set(rec.id, rec);
      return rec;
    },
    async updateEducation(userId, id, input) {
      const existing = educations.get(id);
      if (!existing || existing.userId !== userId) return null;
      const next: EducationRecord = {
        ...existing,
        institution: input.institution,
        degree: input.degree,
        fieldOfStudy: input.fieldOfStudy,
        startDate: input.startDate ? input.startDate.toISOString() : null,
        endDate: input.endDate ? input.endDate.toISOString() : null,
        description: input.description,
        updatedAt: new Date().toISOString(),
      };
      educations.set(id, next);
      return next;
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
      return [...skills.values()].filter((s) => s.userId === userId);
    },
    async addUserSkill(userId, input) {
      const norm = normalizeSkillName(input.skillName);
      let skill = catalog.get(norm);
      if (!skill) {
        skill = {
          id: `sk_${seq++}`,
          name: input.skillName,
          normalizedName: norm,
          category: input.category,
        };
        catalog.set(norm, skill);
      }
      if (
        [...skills.values()].some(
          (s) => s.userId === userId && s.skillId === skill.id,
        )
      ) {
        return { status: 'duplicate' };
      }
      const now = new Date().toISOString();
      const rec: UserSkillRecord = {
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
      skills.set(rec.id, rec);
      return { status: 'created', skill: rec };
    },
    async updateUserSkill(userId, id, input) {
      const existing = skills.get(id);
      if (!existing || existing.userId !== userId) return null;
      const next: UserSkillRecord = {
        ...existing,
        proficiencyLevel: input.proficiencyLevel,
        evidence: input.evidence,
        updatedAt: new Date().toISOString(),
      };
      skills.set(id, next);
      return next;
    },
    async deleteUserSkill(userId, id) {
      const existing = skills.get(id);
      if (!existing || existing.userId !== userId) return false;
      return skills.delete(id);
    },
    async getCareerPreference(userId) {
      return preferences.get(userId) ?? null;
    },
    async upsertCareerPreference(userId, input) {
      const rec: CareerPreferenceRecord = {
        id: preferences.get(userId)?.id ?? `pref_${seq++}`,
        userId,
        ...input,
        updatedAt: new Date().toISOString(),
      };
      preferences.set(userId, rec);
      return rec;
    },
  };
}

describe('/api/profile HTTP routes', () => {
  let closeServer: (() => Promise<void>) | undefined;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = undefined;
    }
  });

  async function startServer() {
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const prisma = {
      $queryRaw: vi.fn(async () => [{ '1': 1 }]),
    } as unknown as PrismaClient;

    const container = createContainer(loadConfig(TEST_ENV), {
      prisma,
      logger,
      profileRepository: createMemoryProfileRepo(),
    });
    const app = createApp(container);
    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    closeServer = () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );

    const { port } = server.address() as AddressInfo;
    const tokenA = container.tokenService.signAccessToken('usr_a');
    const tokenB = container.tokenService.signAccessToken('usr_b');
    return { baseUrl: `http://127.0.0.1:${port}`, tokenA, tokenB };
  }

  it('requires auth and supports full Profile, Experience, Education, Skill, and Preferences CRUD with ownership enforcement', async () => {
    const { baseUrl, tokenA, tokenB } = await startServer();

    expect((await fetch(`${baseUrl}/api/profile`)).status).toBe(401);

    const headersA = {
      Authorization: `Bearer ${tokenA}`,
      'Content-Type': 'application/json',
    };
    const headersB = {
      Authorization: `Bearer ${tokenB}`,
      'Content-Type': 'application/json',
    };

    // Profile GET/PUT + validation error
    expect((await fetch(`${baseUrl}/api/profile`, { headers: headersA })).status).toBe(200);
    const badProfile = await fetch(`${baseUrl}/api/profile`, {
      method: 'PUT',
      headers: headersA,
      body: JSON.stringify({ fullName: '' }),
    });
    expect(badProfile.status).toBe(400);

    const putProfile = await fetch(`${baseUrl}/api/profile`, {
      method: 'PUT',
      headers: headersA,
      body: JSON.stringify({
        fullName: 'Alice Martin',
        summary: 'Staff Engineer',
        location: 'Montreal, QC',
      }),
    });
    expect(putProfile.status).toBe(200);

    // Experiences CRUD + cross-user 404
    const expCreate = await fetch(`${baseUrl}/api/profile/experiences`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        company: 'Vercel',
        title: 'Senior Frontend Engineer',
        startDate: '2023-01-01',
        isCurrent: true,
      }),
    });
    expect(expCreate.status).toBe(201);
    const { data: exp } = (await expCreate.json()) as { data: { id: string } };

    expect((await fetch(`${baseUrl}/api/profile/experiences`, { headers: headersA })).status).toBe(200);
    expect(
      (
        await fetch(`${baseUrl}/api/profile/experiences/${exp.id}`, {
          method: 'PUT',
          headers: headersB,
          body: JSON.stringify({
            company: 'Hijack',
            title: 'Hack',
            startDate: '2023-01-01',
            isCurrent: true,
          }),
        })
      ).status,
    ).toBe(404);
    const expUpdateA = await fetch(`${baseUrl}/api/profile/experiences/${exp.id}`, {
      method: 'PUT',
      headers: headersA,
      body: JSON.stringify({
        company: 'Vercel',
        title: 'Staff Frontend Engineer',
        startDate: '2023-01-01',
        isCurrent: true,
      }),
    });
    const expUpdateABody = await expUpdateA.json();
    expect({ status: expUpdateA.status, body: expUpdateABody }).toMatchObject({
      status: 200,
      body: { data: { title: 'Staff Frontend Engineer' } },
    });
    expect(
      (
        await fetch(`${baseUrl}/api/profile/experiences/${exp.id}`, {
          method: 'DELETE',
          headers: headersB,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await fetch(`${baseUrl}/api/profile/experiences/${exp.id}`, {
          method: 'DELETE',
          headers: headersA,
        })
      ).status,
    ).toBe(200);

    // Educations CRUD + cross-user 404
    const eduCreate = await fetch(`${baseUrl}/api/profile/educations`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        institution: 'McGill University',
        degree: 'B.Eng.',
        fieldOfStudy: 'Software Engineering',
      }),
    });
    expect(eduCreate.status).toBe(201);
    const { data: edu } = (await eduCreate.json()) as { data: { id: string } };

    expect((await fetch(`${baseUrl}/api/profile/educations`, { headers: headersA })).status).toBe(200);
    expect(
      (
        await fetch(`${baseUrl}/api/profile/educations/${edu.id}`, {
          method: 'PUT',
          headers: headersA,
          body: JSON.stringify({
            institution: 'McGill University',
            degree: 'B.Eng. Honours',
          }),
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await fetch(`${baseUrl}/api/profile/educations/${edu.id}`, {
          method: 'DELETE',
          headers: headersB,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await fetch(`${baseUrl}/api/profile/educations/${edu.id}`, {
          method: 'DELETE',
          headers: headersA,
        })
      ).status,
    ).toBe(200);

    // Skills catalog + CRUD + duplicate 409 + cross-user 404
    const catalogRes = await fetch(
      `${baseUrl}/api/profile/skills/catalog?q=type&limit=5`,
      { headers: headersA },
    );
    expect(catalogRes.status).toBe(200);
    const catalogBody = (await catalogRes.json()) as {
      data: Array<{ normalizedName: string }>;
    };
    expect(catalogBody.data[0]?.normalizedName).toBe('typescript');

    const skillCreate = await fetch(`${baseUrl}/api/profile/skills`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        skillName: 'TypeScript',
        proficiencyLevel: 'expert',
      }),
    });
    expect(skillCreate.status).toBe(201);
    const { data: skill } = (await skillCreate.json()) as {
      data: { id: string };
    };

    const dupSkill = await fetch(`${baseUrl}/api/profile/skills`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        skillName: 'typescript',
        proficiencyLevel: 'advanced',
      }),
    });
    expect(dupSkill.status).toBe(409);
    const dupBody = (await dupSkill.json()) as { error: { code: string } };
    expect(dupBody.error.code).toBe(ERROR_CODES.PROFILE_SKILL_ALREADY_EXISTS);

    expect((await fetch(`${baseUrl}/api/profile/skills`, { headers: headersA })).status).toBe(200);
    expect(
      (
        await fetch(`${baseUrl}/api/profile/skills/${skill.id}`, {
          method: 'PUT',
          headers: headersA,
          body: JSON.stringify({ proficiencyLevel: 'advanced' }),
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await fetch(`${baseUrl}/api/profile/skills/${skill.id}`, {
          method: 'DELETE',
          headers: headersB,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await fetch(`${baseUrl}/api/profile/skills/${skill.id}`, {
          method: 'DELETE',
          headers: headersA,
        })
      ).status,
    ).toBe(200);

    // Career Preferences GET/PUT
    expect((await fetch(`${baseUrl}/api/profile/preferences`, { headers: headersA })).status).toBe(200);
    const prefPut = await fetch(`${baseUrl}/api/profile/preferences`, {
      method: 'PUT',
      headers: headersA,
      body: JSON.stringify({
        targetRoles: ['Staff Product Engineer'],
        preferredLocations: ['Montreal, QC'],
        workMode: 'remote',
        seniorityLevel: 'staff',
        searchSettings: { includeRemoteWorldwide: true, currency: 'CAD' },
      }),
    });
    expect(prefPut.status).toBe(200);
    const prefBody = (await prefPut.json()) as {
      data: { workMode: string; targetRoles: string[] };
    };
    expect(prefBody.data.workMode).toBe('remote');
    expect(prefBody.data.targetRoles).toEqual(['Staff Product Engineer']);
  });
});
