import type { SeniorityLevel, WorkMode } from '@careerpilot/shared';

export interface JobSearchQuery {
  readonly q?: string;
  readonly location?: string;
  readonly workMode?: WorkMode;
  readonly seniorityLevel?: SeniorityLevel;
  readonly skills?: readonly string[];
  readonly savedOnly?: boolean;
  readonly userId?: string;
  readonly page: number;
  readonly limit: number;
}

export interface JobSearchSummary {
  readonly id: string;
  readonly title: string;
  readonly company: string;
  readonly location: string | null;
  readonly workMode: string | null;
  readonly seniorityLevel: string | null;
  readonly salaryRange: string | null;
  readonly sourceName: string;
  readonly sourceUrl: string | null;
  readonly postedAt: Date | null;
}

export interface JobSearchResult {
  readonly items: readonly JobSearchSummary[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
}

export interface IJobSearchProvider {
  readonly providerName: string;
  search(query: JobSearchQuery): Promise<JobSearchResult>;
}
