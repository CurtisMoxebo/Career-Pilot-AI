import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  IJobSearchProvider,
  JobSearchQuery,
  JobSearchResult,
} from '../interfaces/index.js';

export class MariaDbJobSearchProvider implements IJobSearchProvider {
  readonly providerName = 'mariadb';

  constructor(private readonly prisma: PrismaClient) {}

  async search(query: JobSearchQuery): Promise<JobSearchResult> {
    const where: Prisma.JobWhereInput = {};

    if (query.q) {
      where.OR = [
        { title: { contains: query.q } },
        { company: { contains: query.q } },
        { description: { contains: query.q } },
      ];
    }
    if (query.location) {
      where.location = { contains: query.location };
    }
    if (query.workMode) {
      where.workMode = query.workMode;
    }
    if (query.seniorityLevel) {
      where.seniorityLevel = query.seniorityLevel;
    }
    if (query.savedOnly && query.userId) {
      where.savedBy = { some: { userId: query.userId } };
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      this.prisma.job.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          company: true,
          location: true,
          workMode: true,
          seniorityLevel: true,
          salaryRange: true,
          sourceName: true,
          sourceUrl: true,
          postedAt: true,
        },
      }),
      this.prisma.job.count({ where }),
    ]);

    return { items, total, page: query.page, limit: query.limit };
  }
}
