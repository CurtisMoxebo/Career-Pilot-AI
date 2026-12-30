import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PrismaClient } from '@prisma/client';
import { ERROR_CODES, paginationQuerySchema } from '@careerpilot/shared';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createApp } from '../app.js';
import { loadConfig } from '../config/index.js';
import { createContainer } from '../container/create-container.js';
import { LocalPrivateFileStorage } from '../integrations/adapters/index.js';
import type {
  EmailTemplatePayload,
  IEmailService,
  ILogger,
} from '../integrations/interfaces/index.js';
import { REFRESH_COOKIE_NAME } from '../modules/auth/auth.routes.js';
import {
  createTestPrismaClient,
  ensureTestDatabaseMigrated,
  resetTestDatabase,
  resolveTestDatabaseUrl,
  seedDeterministicTestFixtures,
  type DeterministicSeedResult,
} from '../testing/test-db.js';

function extractCookiePair(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = new RegExp(`${REFRESH_COOKIE_NAME}=([^;]+)`).exec(
    setCookieHeader,
  );
  return match?.[0] ?? '';
}

describe('MariaDB + Prisma + Express end-to-end integration suite', () => {
  let testDbUrl: string;
  let prisma: PrismaClient;
  let uploadDir: string;
  let fileStorage: LocalPrivateFileStorage;
  let sentEmails: EmailTemplatePayload[];
  let baseUrl: string;
  let closeServer: (() => Promise<void>) | undefined;
  let seed: DeterministicSeedResult;

  beforeAll(async () => {
    testDbUrl = resolveTestDatabaseUrl();
    ensureTestDatabaseMigrated(testDbUrl);
    prisma = createTestPrismaClient(testDbUrl);
    await prisma.$connect();
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    seed = await seedDeterministicTestFixtures(prisma);

    uploadDir = mkdtempSync(join(tmpdir(), 'careerpilot-it-'));
    fileStorage = new LocalPrivateFileStorage(uploadDir);
    sentEmails = [];

    const emailService: IEmailService = {
      providerName: 'integration-memory-email',
      async sendTemplate(payload) {
        sentEmails.push(payload);
      },
    };
    const logger: ILogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };

    const config = loadConfig({
      NODE_ENV: 'test',
      DATABASE_URL: testDbUrl,
      JWT_ACCESS_SECRET: 'integration-test-access-secret-1234',
      JWT_REFRESH_SECRET: 'integration-test-refresh-secret-5678',
      AI_PROVIDER: 'mock',
      PRIVATE_UPLOAD_DIR: uploadDir,
    });
    const container = createContainer(config, {
      prisma,
      logger,
      emailService,
      fileStorage,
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
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = undefined;
    }
    rmSync(uploadDir, { recursive: true, force: true });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('connects /api/health to real MariaDB and enforces auth rotation + reuse-chain revocation', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    const healthBody = (await healthRes.json()) as {
      data: { database: string };
    };
    expect(healthBody.data.database).toBe('connected');

    // Register user persisted in MariaDB
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'elena@example.org',
        password: 'StrongPassword123!',
        fullName: 'Elena Rostova',
        consentAccepted: true,
        consentVersion: 'v2.4',
      }),
    });
    expect(regRes.status).toBe(201);
    const cookie1 = extractCookiePair(regRes.headers.get('set-cookie'));
    expect(cookie1).toContain(`${REFRESH_COOKIE_NAME}=`);

    // Duplicate registration rejected with 409
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'ELENA@example.org',
        password: 'StrongPassword123!',
        fullName: 'Duplicate User',
        consentAccepted: true,
      }),
    });
    expect(dupRes.status).toBe(409);
    const dupBody = (await dupRes.json()) as { error: { code: string } };
    expect(dupBody.error.code).toBe(ERROR_CODES.AUTH_EMAIL_ALREADY_EXISTS);

    // Rotate refresh token
    const refreshRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookie1 },
    });
    expect(refreshRes.status).toBe(200);
    const cookie2 = extractCookiePair(refreshRes.headers.get('set-cookie'));
    expect(cookie2).not.toBe(cookie1);

    // Replaying revoked cookie1 revokes the entire chain (including cookie2)
    const replayRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookie1 },
    });
    expect(replayRes.status).toBe(401);

    const postRevokeRes = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookie2 },
    });
    expect(postRevokeRes.status).toBe(401);
  });

  it('enforces Prisma unique constraints, cross-user ownership isolation, and localized validation errors', async () => {
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@example.org',
        password: 'StrongPassword123!',
        fullName: 'Alice Martin',
        consentAccepted: true,
      }),
    });
    const bodyA = (await regA.json()) as {
      data: { accessToken: string; user: { id: string } };
    };

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'bob@example.org',
        password: 'StrongPassword123!',
        fullName: 'Bob Tremblay',
        consentAccepted: true,
      }),
    });
    const bodyB = (await regB.json()) as {
      data: { accessToken: string; user: { id: string } };
    };

    // Unauthenticated access to protected endpoints is rejected with 401
    const unauthRes = await fetch(`${baseUrl}/api/account/settings`);
    expect(unauthRes.status).toBe(401);
    const unauthBody = (await unauthRes.json()) as { error: { code: string } };
    expect(unauthBody.error.code).toBe(ERROR_CODES.AUTH_UNAUTHORIZED);

    // Updating Alice's preferences does not leak into Bob's settings
    await fetch(`${baseUrl}/api/account/ui-preferences`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${bodyA.data.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ preferredLocale: 'fr', preferredTheme: 'dark' }),
    });

    const bobSettingsRes = await fetch(`${baseUrl}/api/account/settings`, {
      headers: { Authorization: `Bearer ${bodyB.data.accessToken}` },
    });
    expect(bobSettingsRes.status).toBe(200);
    const bobSettings = (await bobSettingsRes.json()) as {
      data: { email: string; preferredLocale: string | null; preferredTheme: string };
    };
    expect(bobSettings.data.email).toBe('bob@example.org');
    expect(bobSettings.data.preferredTheme).toBe('system');

    // Cross-user scoped export isolation: Alice's private application is never visible in Bob's export
    const aliceApp = await prisma.application.create({
      data: {
        userId: bodyA.data.user.id,
        jobId: seed.primaryJobId,
        status: 'applied',
      },
    });
    const crossUserLookup = await prisma.application.findFirst({
      where: { id: aliceApp.id, userId: bodyB.data.user.id },
    });
    expect(crossUserLookup).toBeNull();

    const bobExportRes = await fetch(`${baseUrl}/api/account/export`, {
      headers: { Authorization: `Bearer ${bodyB.data.accessToken}` },
    });
    expect(bobExportRes.status).toBe(200);
    const bobExport = (await bobExportRes.json()) as {
      data: { applications: unknown[] };
    };
    expect(bobExport.data.applications).toHaveLength(0);

    // Database-level unique constraint on OAuthAccount(provider, providerAccountId)
    await prisma.oAuthAccount.create({
      data: {
        userId: bodyA.data.user.id,
        provider: 'google',
        providerAccountId: 'google-sub-999',
        email: 'alice@example.org',
      },
    });
    await expect(
      prisma.oAuthAccount.create({
        data: {
          userId: bodyB.data.user.id,
          provider: 'google',
          providerAccountId: 'google-sub-999',
          email: 'bob@example.org',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });

    // Deterministic pagination against real seeded MariaDB Job records
    const page1 = paginationQuerySchema.parse({ page: '1', limit: '2' });
    const page2 = paginationQuerySchema.parse({ page: '2', limit: '2' });
    const [totalJobs, jobsPage1, jobsPage2] = await Promise.all([
      prisma.job.count(),
      prisma.job.findMany({
        orderBy: { externalId: 'asc' },
        skip: (page1.page - 1) * page1.limit,
        take: page1.limit,
      }),
      prisma.job.findMany({
        orderBy: { externalId: 'asc' },
        skip: (page2.page - 1) * page2.limit,
        take: page2.limit,
      }),
    ]);
    expect(totalJobs).toBe(3);
    expect(jobsPage1).toHaveLength(2);
    expect(jobsPage2).toHaveLength(1);
    expect(jobsPage1[0]?.id).toBe(seed.primaryJobId);
    expect(jobsPage1[1]?.id).toBe(seed.secondaryJobId);
    expect(jobsPage2[0]?.id).toBe(seed.tertiaryJobId);

    // Localized French validation error + 404 error via Accept-Language
    const badDeleteRes = await fetch(`${baseUrl}/api/account`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${bodyA.data.accessToken}`,
        'Content-Type': 'application/json',
        'Accept-Language': 'fr-CA,fr;q=0.9',
      },
      body: JSON.stringify({ confirmation: 'wrong' }),
    });
    expect(badDeleteRes.status).toBe(400);
    const badDeleteBody = (await badDeleteRes.json()) as {
      error: { code: string; message: string; details: Array<{ field: string }> };
    };
    expect(badDeleteBody.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(badDeleteBody.error.message).toContain('données');
    expect(badDeleteBody.error.details[0]?.field).toBe('confirmation');

    const notFoundFrRes = await fetch(`${baseUrl}/api/unknown-resource`, {
      headers: { 'Accept-Language': 'fr' },
    });
    expect(notFoundFrRes.status).toBe(404);
    const notFoundFrBody = (await notFoundFrRes.json()) as {
      error: { code: string; message: string };
    };
    expect(notFoundFrBody.error.code).toBe(ERROR_CODES.NOT_FOUND);
    expect(notFoundFrBody.error.message).toContain('introuvable');
  });

  it('executes single-use password reset, Law 25 full export, and cascading deletion with physical file removal', async () => {
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'carol@example.org',
        password: 'InitialPassword123!',
        fullName: 'Carol Gagnon',
        consentAccepted: true,
      }),
    });
    const bodyA = (await regA.json()) as {
      data: { accessToken: string; user: { id: string } };
    };
    const userAId = bodyA.data.user.id;

    // Register second user whose data must survive User A deletion
    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'survivor@example.org',
        password: 'InitialPassword123!',
        fullName: 'Survivor User',
        consentAccepted: true,
      }),
    });
    const bodyB = (await regB.json()) as {
      data: { user: { id: string } };
    };

    // Password reset persisted end-to-end in MariaDB
    const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept-Language': 'fr',
      },
      body: JSON.stringify({ email: 'carol@example.org' }),
    });
    expect(forgotRes.status).toBe(200);
    expect(sentEmails).toHaveLength(1);
    const resetToken =
      new URL(String(sentEmails[0]?.variables.resetUrl)).searchParams.get(
        'token',
      ) ?? '';

    const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: resetToken,
        newPassword: 'UpdatedPassword999!',
      }),
    });
    expect(resetRes.status).toBe(200);

    // Reusing a consumed single-use reset token fails
    const replayResetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: resetToken,
        newPassword: 'AnotherPassword999!',
      }),
    });
    expect(replayResetRes.status).toBe(400);
    const replayResetBody = (await replayResetRes.json()) as {
      error: { code: string };
    };
    expect(replayResetBody.error.code).toBe(
      ERROR_CODES.AUTH_RESET_TOKEN_INVALID,
    );

    // Log in with new password
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'carol@example.org',
        password: 'UpdatedPassword999!',
      }),
    });
    expect(loginRes.status).toBe(200);
    const {
      data: { accessToken },
    } = (await loginRes.json()) as { data: { accessToken: string } };

    // Populate child tables + real private resume file for User A
    const storageKey = await fileStorage.save(
      Buffer.from('Carol Gagnon — Staff Engineer'),
      {
        userId: userAId,
        originalFileName: 'carol-resume.txt',
        mimeType: 'text/plain',
      },
    );

    const resume = await prisma.resume.create({
      data: {
        userId: userAId,
        originalFileName: 'carol-resume.txt',
        mimeType: 'text/plain',
        fileSizeBytes: 29,
        storageKey,
        isPrimary: true,
        processingStatus: 'analyzed',
        analyses: {
          create: {
            findings: { summary: 'Strong fit' },
            strengths: ['TypeScript'],
            gaps: ['Kubernetes'],
            recommendations: ['Quantify impact'],
            overallScore: 88,
            modelVersion: 'mock-v1',
          },
        },
      },
    });

    await prisma.userSkill.create({
      data: {
        userId: userAId,
        skillId: seed.typescriptSkillId,
        proficiencyLevel: 'expert',
      },
    });
    await prisma.application.create({
      data: {
        userId: userAId,
        jobId: seed.primaryJobId,
        resumeId: resume.id,
        status: 'applied',
      },
    });
    await prisma.interviewSession.create({
      data: {
        userId: userAId,
        jobId: seed.primaryJobId,
        roleTitle: 'Staff Product Engineer',
        questions: {
          create: {
            orderIndex: 1,
            questionText: 'Describe a complex architecture decision.',
          },
        },
      },
    });
    await prisma.careerConversation.create({
      data: {
        userId: userAId,
        title: 'Negotiation Strategy',
        messages: {
          create: {
            role: 'user',
            content: 'How should I evaluate equity?',
          },
        },
      },
    });
    await prisma.backgroundTask.create({
      data: {
        userId: userAId,
        taskType: 'resume_analysis',
        payload: { resumeId: resume.id },
      },
    });

    // Law 25 JSON Export includes nested child records & excludes secrets
    const exportRes = await fetch(`${baseUrl}/api/account/export`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(exportRes.status).toBe(200);
    const exportBody = (await exportRes.json()) as {
      data: {
        user: Record<string, unknown>;
        resumes: Array<{ analyses: unknown[] }>;
        interviewSessions: Array<{ questions: unknown[] }>;
        careerConversations: Array<{ messages: unknown[] }>;
        applications: unknown[];
      };
    };
    expect(exportBody.data.user).not.toHaveProperty('passwordHash');
    expect(exportBody.data.resumes[0]?.analyses).toHaveLength(1);
    expect(exportBody.data.interviewSessions[0]?.questions).toHaveLength(1);
    expect(exportBody.data.careerConversations[0]?.messages).toHaveLength(1);
    expect(exportBody.data.applications).toHaveLength(1);

    // Law 25 Account Deletion removes physical file + cascades all DB tables
    const deleteRes = await fetch(`${baseUrl}/api/account`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ confirmation: 'DELETE' }),
    });
    expect(deleteRes.status).toBe(200);

    // Physical private file deleted
    await expect(fileStorage.read(storageKey)).rejects.toThrow();

    // All User A rows cascaded/purged in MariaDB
    const [
      userACount,
      resumeCount,
      analysisCount,
      appCount,
      questionCount,
      messageCount,
      taskCount,
      userBCount,
    ] = await Promise.all([
      prisma.user.count({ where: { id: userAId } }),
      prisma.resume.count({ where: { userId: userAId } }),
      prisma.resumeAnalysis.count(),
      prisma.application.count({ where: { userId: userAId } }),
      prisma.interviewQuestion.count(),
      prisma.careerMessage.count(),
      prisma.backgroundTask.count({ where: { userId: userAId } }),
      prisma.user.count({ where: { id: bodyB.data.user.id } }),
    ]);

    expect(userACount).toBe(0);
    expect(resumeCount).toBe(0);
    expect(analysisCount).toBe(0);
    expect(appCount).toBe(0);
    expect(questionCount).toBe(0);
    expect(messageCount).toBe(0);
    expect(taskCount).toBe(0);
    expect(userBCount).toBe(1);
  });

  it('persists Profile, Experience, Education, normalized Skills, and Career Preferences in MariaDB with cross-user ownership denial', async () => {
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'diana@example.org',
        password: 'StrongPassword123!',
        fullName: 'Diana Prince',
        consentAccepted: true,
      }),
    });
    const {
      data: { accessToken: tokenA },
    } = (await regA.json()) as { data: { accessToken: string } };

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'clark@example.org',
        password: 'StrongPassword123!',
        fullName: 'Clark Kent',
        consentAccepted: true,
      }),
    });
    const {
      data: { accessToken: tokenB },
    } = (await regB.json()) as { data: { accessToken: string } };

    const headersA = {
      Authorization: `Bearer ${tokenA}`,
      'Content-Type': 'application/json',
    };
    const headersB = {
      Authorization: `Bearer ${tokenB}`,
      'Content-Type': 'application/json',
    };

    // PUT / GET /api/profile
    const putProfile = await fetch(`${baseUrl}/api/profile`, {
      method: 'PUT',
      headers: headersA,
      body: JSON.stringify({
        fullName: 'Diana Prince',
        summary: 'Staff Product Engineer focused on accessibility and scale.',
        phone: '+1 514-555-0192',
        location: 'Montreal, QC',
        linkedinUrl: 'https://linkedin.com/in/diana',
        portfolioUrl: 'https://diana.dev',
      }),
    });
    expect(putProfile.status).toBe(200);
    const getProfile = await fetch(`${baseUrl}/api/profile`, {
      headers: headersA,
    });
    const profileBody = (await getProfile.json()) as {
      data: { fullName: string; location: string; portfolioUrl: string };
    };
    expect(profileBody.data.fullName).toBe('Diana Prince');
    expect(profileBody.data.location).toBe('Montreal, QC');
    expect(profileBody.data.portfolioUrl).toBe('https://diana.dev');

    // Experiences CRUD + cross-user 404
    const expCreate = await fetch(`${baseUrl}/api/profile/experiences`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        company: 'Vercel',
        title: 'Senior Frontend Engineer',
        location: 'Remote',
        startDate: '2023-02-01',
        isCurrent: true,
        description: 'Edge caching & design systems',
      }),
    });
    expect(expCreate.status).toBe(201);
    const { data: exp } = (await expCreate.json()) as { data: { id: string } };

    const crossExpUpdate = await fetch(
      `${baseUrl}/api/profile/experiences/${exp.id}`,
      {
        method: 'PUT',
        headers: headersB,
        body: JSON.stringify({
          company: 'EvilCorp',
          title: 'Hijacked',
          startDate: '2023-02-01',
          isCurrent: true,
        }),
      },
    );
    expect(crossExpUpdate.status).toBe(404);
    expect(
      ((await crossExpUpdate.json()) as { error: { code: string } }).error.code,
    ).toBe(ERROR_CODES.PROFILE_EXPERIENCE_NOT_FOUND);

    const ownExpUpdate = await fetch(
      `${baseUrl}/api/profile/experiences/${exp.id}`,
      {
        method: 'PUT',
        headers: headersA,
        body: JSON.stringify({
          company: 'Vercel',
          title: 'Staff Frontend Engineer',
          startDate: '2023-02-01',
          isCurrent: true,
        }),
      },
    );
    expect(ownExpUpdate.status).toBe(200);

    // Educations CRUD + cross-user 404
    const eduCreate = await fetch(`${baseUrl}/api/profile/educations`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        institution: 'McGill University',
        degree: 'B.Eng.',
        fieldOfStudy: 'Software Engineering',
        startDate: '2015-09-01',
        endDate: '2019-05-01',
      }),
    });
    expect(eduCreate.status).toBe(201);
    const { data: edu } = (await eduCreate.json()) as { data: { id: string } };

    expect(
      (
        await fetch(`${baseUrl}/api/profile/educations/${edu.id}`, {
          method: 'DELETE',
          headers: headersB,
        })
      ).status,
    ).toBe(404);

    // Normalized Skill catalog search + auto-normalization + duplicate 409
    const catalogRes = await fetch(
      `${baseUrl}/api/profile/skills/catalog?q=type`,
      { headers: headersA },
    );
    expect(catalogRes.status).toBe(200);
    const catalogBody = (await catalogRes.json()) as {
      data: Array<{ id: string; normalizedName: string }>;
    };
    expect(catalogBody.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: seed.typescriptSkillId,
          normalizedName: 'typescript',
        }),
      ]),
    );

    const tsSkillRes = await fetch(`${baseUrl}/api/profile/skills`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        skillName: '  TypeScript  ',
        proficiencyLevel: 'expert',
        evidence: '7+ years production TypeScript',
      }),
    });
    expect(tsSkillRes.status).toBe(201);
    const { data: tsSkill } = (await tsSkillRes.json()) as {
      data: { id: string; skillId: string; normalizedName: string };
    };
    expect(tsSkill.skillId).toBe(seed.typescriptSkillId);

    const graphqlSkillRes = await fetch(`${baseUrl}/api/profile/skills`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        skillName: 'GraphQL',
        category: 'backend',
        proficiencyLevel: 'advanced',
      }),
    });
    expect(graphqlSkillRes.status).toBe(201);
    const { data: graphqlSkill } = (await graphqlSkillRes.json()) as {
      data: { id: string; normalizedName: string };
    };
    expect(graphqlSkill.normalizedName).toBe('graphql');

    const dupSkillRes = await fetch(`${baseUrl}/api/profile/skills`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        skillName: 'typescript',
        proficiencyLevel: 'beginner',
      }),
    });
    expect(dupSkillRes.status).toBe(409);

    expect(
      (
        await fetch(`${baseUrl}/api/profile/skills/${tsSkill.id}`, {
          method: 'DELETE',
          headers: headersB,
        })
      ).status,
    ).toBe(404);

    // Career Preferences PUT / GET
    const putPrefs = await fetch(`${baseUrl}/api/profile/preferences`, {
      method: 'PUT',
      headers: headersA,
      body: JSON.stringify({
        targetRoles: ['Staff Product Engineer', 'staff product engineer', 'Frontend Architect'],
        preferredLocations: ['Montreal, QC', 'Remote (North America)'],
        workMode: 'remote',
        seniorityLevel: 'staff',
        searchSettings: {
          includeRemoteWorldwide: true,
          minSalary: 160000,
          maxSalary: 220000,
          currency: 'CAD',
          aiOutputLocale: 'en',
        },
      }),
    });
    expect(putPrefs.status).toBe(200);
    const getPrefs = await fetch(`${baseUrl}/api/profile/preferences`, {
      headers: headersA,
    });
    const prefsBody = (await getPrefs.json()) as {
      data: {
        targetRoles: string[];
        workMode: string;
        seniorityLevel: string;
        searchSettings: { currency: string };
      };
    };
    expect(prefsBody.data.targetRoles).toEqual([
      'Staff Product Engineer',
      'Frontend Architect',
    ]);
    expect(prefsBody.data.workMode).toBe('remote');
    expect(prefsBody.data.searchSettings.currency).toBe('CAD');

    // Verify Law 25 export includes all persisted profile data
    const exportRes = await fetch(`${baseUrl}/api/account/export`, {
      headers: headersA,
    });
    expect(exportRes.status).toBe(200);
    const exportBody = (await exportRes.json()) as {
      data: {
        profile: { fullName: string };
        careerPreference: { workMode: string };
        experiences: unknown[];
        educations: unknown[];
        skills: unknown[];
      };
    };
    expect(exportBody.data.profile.fullName).toBe('Diana Prince');
    expect(exportBody.data.careerPreference.workMode).toBe('remote');
    expect(exportBody.data.experiences).toHaveLength(1);
    expect(exportBody.data.educations).toHaveLength(1);
    expect(exportBody.data.skills).toHaveLength(2);

    // Owner deletes work cleanly
    expect(
      (
        await fetch(`${baseUrl}/api/profile/skills/${graphqlSkill.id}`, {
          method: 'DELETE',
          headers: headersA,
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await fetch(`${baseUrl}/api/profile/educations/${edu.id}`, {
          method: 'DELETE',
          headers: headersA,
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await fetch(`${baseUrl}/api/profile/experiences/${exp.id}`, {
          method: 'DELETE',
          headers: headersA,
        })
      ).status,
    ).toBe(200);
  });
});
