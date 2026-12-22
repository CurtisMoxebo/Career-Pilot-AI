import { PrismaClient } from '@prisma/client';

export interface DatabaseClientOptions {
  readonly databaseUrl?: string;
  readonly logQueries?: boolean;
}

export function createPrismaClient(
  options: DatabaseClientOptions = {},
): PrismaClient {
  return new PrismaClient({
    datasources: options.databaseUrl
      ? { db: { url: options.databaseUrl } }
      : undefined,
    log: options.logQueries ? ['query', 'warn', 'error'] : ['warn', 'error'],
  });
}

export function normalizeSkillName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}
