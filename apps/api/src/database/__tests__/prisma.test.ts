import { describe, expect, it } from 'vitest';
import { createPrismaClient, normalizeSkillName } from '../prisma.js';
import { SEED_JOBS, SEED_SKILLS } from '../seed-data.js';

describe('database helpers and seed data', () => {
  it('normalizes skill names consistently by trimming, lowercasing, and collapsing spaces', () => {
    expect(normalizeSkillName('  TypeScript  ')).toBe('typescript');
    expect(normalizeSkillName('Design   Systems')).toBe('design systems');
    expect(normalizeSkillName('Node.js')).toBe('node.js');
  });

  it('creates a PrismaClient instance with optional overrides', () => {
    const defaultClient = createPrismaClient();
    const customClient = createPrismaClient({
      databaseUrl: 'mysql://user:pass@localhost:3306/careerpilot_test',
      logQueries: true,
    });

    expect(defaultClient).toBeDefined();
    expect(customClient).toBeDefined();
  });

  it('ensures seed skills have unique normalized names and all job skills exist in SEED_SKILLS', () => {
    const normalizedSkills = SEED_SKILLS.map((s) => normalizeSkillName(s.name));
    expect(new Set(normalizedSkills).size).toBe(SEED_SKILLS.length);

    const skillSet = new Set(normalizedSkills);
    for (const job of SEED_JOBS) {
      expect(job.externalId.length).toBeGreaterThan(0);
      expect(job.skills.length).toBeGreaterThan(0);
      for (const reqSkill of job.skills) {
        expect(skillSet.has(normalizeSkillName(reqSkill.name))).toBe(true);
      }
    }
  });
});
