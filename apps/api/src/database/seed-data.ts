export interface SeedSkillInput {
  readonly name: string;
  readonly category: string;
}

export interface SeedJobInput {
  readonly externalId: string;
  readonly sourceName: string;
  readonly sourceUrl: string;
  readonly title: string;
  readonly company: string;
  readonly location: string;
  readonly workMode: 'remote' | 'hybrid' | 'onsite';
  readonly seniorityLevel: 'junior' | 'mid' | 'senior' | 'staff';
  readonly salaryRange: string;
  readonly description: string;
  readonly skills: readonly {
    readonly name: string;
    readonly requirementLevel: 'required' | 'preferred';
  }[];
}

export const SEED_SKILLS: readonly SeedSkillInput[] = [
  { name: 'TypeScript', category: 'language' },
  { name: 'JavaScript', category: 'language' },
  { name: 'React', category: 'frontend' },
  { name: 'Tailwind CSS', category: 'frontend' },
  { name: 'Node.js', category: 'backend' },
  { name: 'Express', category: 'backend' },
  { name: 'Prisma', category: 'database' },
  { name: 'MariaDB', category: 'database' },
  { name: 'SQL', category: 'database' },
  { name: 'Docker', category: 'devops' },
  { name: 'GitHub Actions', category: 'devops' },
  { name: 'Vitest', category: 'testing' },
  { name: 'Design Systems', category: 'frontend' },
  { name: 'GraphQL', category: 'backend' },
  { name: 'Accessibility (WCAG)', category: 'frontend' },
];

export const SEED_JOBS: readonly SeedJobInput[] = [
  {
    externalId: 'curated-staff-product-engineer-linear',
    sourceName: 'curated',
    sourceUrl: 'https://linear.app/careers',
    title: 'Staff Product Engineer',
    company: 'Linear',
    location: 'Remote (North America)',
    workMode: 'remote',
    seniorityLevel: 'staff',
    salaryRange: '$210k-$245k',
    description:
      'Build high-density TypeScript and React interfaces, accessible design systems, and resilient client state synchronization.',
    skills: [
      { name: 'TypeScript', requirementLevel: 'required' },
      { name: 'React', requirementLevel: 'required' },
      { name: 'Design Systems', requirementLevel: 'required' },
      { name: 'Accessibility (WCAG)', requirementLevel: 'preferred' },
      { name: 'GraphQL', requirementLevel: 'preferred' },
    ],
  },
  {
    externalId: 'curated-fullstack-ts-engineer-montreal',
    sourceName: 'curated',
    sourceUrl: 'https://example.org/jobs/fullstack-ts-montreal',
    title: 'Full-Stack TypeScript Engineer',
    company: 'Nordic Cloud Systems',
    location: 'Montreal, QC',
    workMode: 'hybrid',
    seniorityLevel: 'mid',
    salaryRange: '$115k-$140k CAD',
    description:
      'Design modular Express and Prisma REST APIs backed by MariaDB alongside responsive bilingual React and Tailwind CSS interfaces.',
    skills: [
      { name: 'TypeScript', requirementLevel: 'required' },
      { name: 'React', requirementLevel: 'required' },
      { name: 'Node.js', requirementLevel: 'required' },
      { name: 'Express', requirementLevel: 'required' },
      { name: 'MariaDB', requirementLevel: 'required' },
      { name: 'Docker', requirementLevel: 'preferred' },
    ],
  },
  {
    externalId: 'curated-junior-web-developer-quebec',
    sourceName: 'curated',
    sourceUrl: 'https://example.org/jobs/junior-web-quebec',
    title: 'Junior Web Developer (Bilingual EN/FR)',
    company: 'Atelier Numerique QC',
    location: 'Quebec City, QC',
    workMode: 'remote',
    seniorityLevel: 'junior',
    salaryRange: '$72k-$88k CAD',
    description:
      'Collaborate on accessible React and Tailwind CSS features, write automated Vitest unit tests, and contribute to REST API endpoints.',
    skills: [
      { name: 'JavaScript', requirementLevel: 'required' },
      { name: 'TypeScript', requirementLevel: 'required' },
      { name: 'React', requirementLevel: 'required' },
      { name: 'Tailwind CSS', requirementLevel: 'required' },
      { name: 'Vitest', requirementLevel: 'preferred' },
    ],
  },
];
