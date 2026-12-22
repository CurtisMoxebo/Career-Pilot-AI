import 'dotenv/config';
import { createPrismaClient, normalizeSkillName } from '../src/database/prisma.js';
import { SEED_JOBS, SEED_SKILLS } from '../src/database/seed-data.js';

async function main(): Promise<void> {
  const prisma = createPrismaClient();

  try {
    const skillIdByNormalized = new Map<string, string>();

    for (const skill of SEED_SKILLS) {
      const normalizedName = normalizeSkillName(skill.name);
      const record = await prisma.skill.upsert({
        where: { normalizedName },
        update: { name: skill.name, category: skill.category },
        create: {
          name: skill.name,
          normalizedName,
          category: skill.category,
        },
      });
      skillIdByNormalized.set(normalizedName, record.id);
    }

    for (const job of SEED_JOBS) {
      const jobRecord = await prisma.job.upsert({
        where: {
          sourceName_externalId: {
            sourceName: job.sourceName,
            externalId: job.externalId,
          },
        },
        update: {
          title: job.title,
          company: job.company,
          location: job.location,
          workMode: job.workMode,
          seniorityLevel: job.seniorityLevel,
          salaryRange: job.salaryRange,
          description: job.description,
          sourceUrl: job.sourceUrl,
        },
        create: {
          externalId: job.externalId,
          sourceName: job.sourceName,
          sourceUrl: job.sourceUrl,
          title: job.title,
          company: job.company,
          location: job.location,
          workMode: job.workMode,
          seniorityLevel: job.seniorityLevel,
          salaryRange: job.salaryRange,
          description: job.description,
          postedAt: new Date(),
        },
      });

      for (const reqSkill of job.skills) {
        const normalizedName = normalizeSkillName(reqSkill.name);
        const skillId = skillIdByNormalized.get(normalizedName);
        if (!skillId) continue;

        await prisma.jobSkill.upsert({
          where: {
            jobId_skillId: {
              jobId: jobRecord.id,
              skillId,
            },
          },
          update: { requirementLevel: reqSkill.requirementLevel },
          create: {
            jobId: jobRecord.id,
            skillId,
            requirementLevel: reqSkill.requirementLevel,
          },
        });
      }
    }

    process.stdout.write(
      `Seeded ${SEED_SKILLS.length} skills and ${SEED_JOBS.length} curated jobs idempotently.\n`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`Seed failed: ${String(error)}\n`);
  process.exit(1);
});
