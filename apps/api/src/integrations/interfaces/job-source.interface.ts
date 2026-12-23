import type {
  JobSkillRequirementLevel,
  SeniorityLevel,
  WorkMode,
} from '@careerpilot/shared';

export interface JobFetchParams {
  readonly query?: string;
  readonly limit?: number;
}

export interface NormalizedJobDto {
  readonly externalId: string;
  readonly sourceName: string;
  readonly sourceUrl?: string;
  readonly title: string;
  readonly company: string;
  readonly description: string;
  readonly location?: string;
  readonly workMode?: WorkMode;
  readonly seniorityLevel?: SeniorityLevel;
  readonly salaryRange?: string;
  readonly postedAt?: Date;
  readonly skills: readonly {
    readonly name: string;
    readonly requirementLevel: JobSkillRequirementLevel;
  }[];
}

export interface IJobSource {
  readonly sourceName: string;
  fetchJobs(params: JobFetchParams): Promise<NormalizedJobDto[]>;
}
