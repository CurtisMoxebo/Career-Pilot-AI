import type {
  Locale,
  SearchSettingsDto,
  SeniorityLevel,
  SkillProficiencyLevel,
  WorkMode,
} from '@careerpilot/shared';

export interface UserProfileData {
  readonly id: string | null;
  readonly userId: string;
  readonly fullName: string;
  readonly summary: string | null;
  readonly phone: string | null;
  readonly location: string | null;
  readonly linkedinUrl: string | null;
  readonly portfolioUrl: string | null;
  readonly updatedAt: string | null;
}

export interface ExperienceData {
  readonly id: string;
  readonly userId: string;
  readonly company: string;
  readonly title: string;
  readonly location: string | null;
  readonly startDate: string;
  readonly endDate: string | null;
  readonly isCurrent: boolean;
  readonly description: string | null;
}

export interface EducationData {
  readonly id: string;
  readonly userId: string;
  readonly institution: string;
  readonly degree: string;
  readonly fieldOfStudy: string | null;
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly description: string | null;
}

export interface SkillCatalogItem {
  readonly id: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly category: string | null;
}

export interface UserSkillData {
  readonly id: string;
  readonly userId: string;
  readonly skillId: string;
  readonly skillName: string;
  readonly normalizedName: string;
  readonly category: string | null;
  readonly proficiencyLevel: SkillProficiencyLevel;
  readonly evidence: string | null;
}

export interface CareerPreferenceData {
  readonly id: string | null;
  readonly userId: string;
  readonly targetRoles: readonly string[];
  readonly preferredLocations: readonly string[];
  readonly workMode: WorkMode | null;
  readonly seniorityLevel: SeniorityLevel | null;
  readonly searchSettings: SearchSettingsDto & { readonly aiOutputLocale?: Locale };
  readonly updatedAt: string | null;
}

export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

export function formatYearRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
  isCurrent: boolean,
  presentLabel: string,
): string {
  const startYear = startDate ? startDate.slice(0, 4) : '';
  const endYear = isCurrent ? presentLabel : endDate ? endDate.slice(0, 4) : '';
  if (startYear && endYear) return `${startYear} – ${endYear}`;
  if (startYear) return startYear;
  if (endYear) return endYear;
  return '';
}

export function parseCommaList(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

export function formatCommaList(items: readonly string[]): string {
  return items.join(', ');
}
