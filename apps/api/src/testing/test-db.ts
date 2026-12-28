import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PrismaClient } from '@prisma/client';
import { config as loadDotenv } from 'dotenv';
import { createPrismaClient } from '../database/prisma.js';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const API_ROOT = resolve(CURRENT_DIR, '../..');

loadDotenv({ path: resolve(API_ROOT, '.env') });

const DEFAULT_TEST_DB_URL =
  'mysql://careerpilot:careerpilot@localhost:3308/careerpilot_test';

const TABLES_TO_TRUNCATE = [
  'BackgroundTask',
  'Notification',
  'CareerMessage',
  'CareerConversation',
  'InterviewQuestion',
  'InterviewSession',
  'CoverLetter',
  'Application',
  'SavedJob',
  'JobMatch',
  'JobSkill',
  'Job',
  'ResumeAnalysis',
  'Resume',
  'Education',
  'Experience',
  'UserSkill',
  'Skill',
  'CareerPreference',
  'UserProfile',
  'PasswordResetToken',
  'RefreshToken',
  'OAuthAccount',
  'User',
] as const;

export function resolveTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL?.trim() || DEFAULT_TEST_DB_URL;
  const parsed = new URL(url);
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName.toLowerCase().includes('test')) {
    throw new Error(
      `Refusing to run integration tests against non-test database "${dbName}"`,
    );
  }
  return url;
}

let migrated = false;

export function ensureTestDatabaseMigrated(testDatabaseUrl: string): void {
  if (migrated) return;
  const command = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  execFileSync(command, ['prisma', 'migrate', 'deploy'], {
    cwd: API_ROOT,
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl,
    },
    stdio: 'pipe',
    shell: process.platform === 'win32',
  });
  migrated = true;
}

export function createTestPrismaClient(testDatabaseUrl: string): PrismaClient {
  return createPrismaClient({
    databaseUrl: testDatabaseUrl,
    logQueries: false,
  });
}

export async function resetTestDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const table of TABLES_TO_TRUNCATE) {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE \`${table}\``);
    }
  } finally {
    await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');
  }
}

export interface DeterministicSeedResult {
  readonly primaryJobId: string;
  readonly secondaryJobId: string;
  readonly tertiaryJobId: string;
  readonly typescriptSkillId: string;
}

export async function seedDeterministicTestFixtures(
  prisma: PrismaClient,
): Promise<DeterministicSeedResult> {
  const [tsSkill, reactSkill, nodeSkill] = await Promise.all([
    prisma.skill.create({
      data: {
        name: 'TypeScript',
        normalizedName: 'typescript',
        category: 'language',
      },
    }),
    prisma.skill.create({
      data: {
        name: 'React',
        normalizedName: 'react',
        category: 'frontend',
      },
    }),
    prisma.skill.create({
      data: {
        name: 'Node.js',
        normalizedName: 'nodejs',
        category: 'backend',
      },
    }),
  ]);

  const primaryJob = await prisma.job.create({
    data: {
      sourceName: 'seed',
      externalId: 'seed-001-staff-eng',
      title: 'Staff Product Engineer',
      company: 'Linear',
      location: 'Montreal, QC (Remote)',
      workMode: 'remote',
      seniorityLevel: 'staff',
      description:
        'Build accessible TypeScript, React, and Node.js systems with strong engineering craft.',
      skills: {
        create: [
          { skillId: tsSkill.id, requirementLevel: 'required' },
          { skillId: reactSkill.id, requirementLevel: 'required' },
        ],
      },
    },
  });

  const secondaryJob = await prisma.job.create({
    data: {
      sourceName: 'seed',
      externalId: 'seed-002-backend-arch',
      title: 'Senior Backend Architect',
      company: 'Stripe',
      location: 'Toronto, ON (Hybrid)',
      workMode: 'hybrid',
      seniorityLevel: 'senior',
      description:
        'Design resilient Node.js APIs, security controls, and modular integration pipelines.',
      skills: {
        create: [{ skillId: nodeSkill.id, requirementLevel: 'required' }],
      },
    },
  });

  const tertiaryJob = await prisma.job.create({
    data: {
      sourceName: 'seed',
      externalId: 'seed-003-frontend-lead',
      title: 'Lead Frontend Engineer',
      company: 'Figma',
      location: 'Quebec City, QC (Remote)',
      workMode: 'remote',
      seniorityLevel: 'lead',
      description:
        'Lead design systems, WCAG AA accessibility, and high-throughput web interfaces.',
      skills: {
        create: [{ skillId: reactSkill.id, requirementLevel: 'required' }],
      },
    },
  });

  return {
    primaryJobId: primaryJob.id,
    secondaryJobId: secondaryJob.id,
    tertiaryJobId: tertiaryJob.id,
    typescriptSkillId: tsSkill.id,
  };
}
