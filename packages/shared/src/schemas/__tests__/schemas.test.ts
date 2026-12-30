import { describe, expect, it } from 'vitest';
import {
  careerPreferenceSchema,
  changePasswordSchema,
  deleteAccountSchema,
  educationSchema,
  experienceSchema,
  forgotPasswordSchema,
  loginSchema,
  paginationQuerySchema,
  privacySettingsSchema,
  registerSchema,
  resetPasswordSchema,
  searchSettingsSchema,
  skillCatalogQuerySchema,
  uiPreferencesSchema,
  updateUserSkillSchema,
  userProfileSchema,
  userSkillSchema,
} from '../index.js';

describe('shared Zod schemas', () => {
  it('applies pagination defaults and rejects out-of-bounds limits', () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
    expect(paginationQuerySchema.parse({ page: '2', limit: '50' })).toEqual({
      page: 2,
      limit: 50,
    });
    expect(() => paginationQuerySchema.parse({ limit: 500 })).toThrow();
  });

  it('validates Law 25 consent and normalizes email on registerSchema', () => {
    const parsed = registerSchema.parse({
      email: '  Elena.Rostova@Example.ORG ',
      password: 'StrongPassword123!',
      fullName: 'Elena Rostova',
      consentAccepted: true,
    });
    expect(parsed.email).toBe('elena.rostova@example.org');
    expect(parsed.consentVersion).toBe('v1.0');

    expect(() =>
      registerSchema.parse({
        email: 'elena@example.org',
        password: 'StrongPassword123!',
        fullName: 'Elena',
        consentAccepted: false,
      }),
    ).toThrow();
  });

  it('validates login, forgot-password, and reset-password payloads', () => {
    expect(
      loginSchema.parse({ email: 'USER@Test.com', password: 'secret' }).email,
    ).toBe('user@test.com');
    expect(forgotPasswordSchema.parse({ email: 'a@b.com' }).email).toBe(
      'a@b.com',
    );
    expect(
      resetPasswordSchema.parse({ token: 'tok_123', newPassword: 'NewPassword1!' })
        .token,
    ).toBe('tok_123');
    expect(() =>
      resetPasswordSchema.parse({ token: 'tok_123', newPassword: 'short' }),
    ).toThrow();
  });

  it('validates UI preferences, profile, skills, and career preferences', () => {
    expect(
      uiPreferencesSchema.parse({ preferredLocale: 'fr', preferredTheme: 'dark' }),
    ).toEqual({ preferredLocale: 'fr', preferredTheme: 'dark' });

    const profile = userProfileSchema.parse({
      fullName: 'Elena Rostova',
      location: 'Montreal, QC',
      linkedinUrl: '',
    });
    expect(profile.fullName).toBe('Elena Rostova');

    const prefs = careerPreferenceSchema.parse({
      targetRoles: ['Staff Product Engineer'],
      workMode: 'remote',
      seniorityLevel: 'staff',
    });
    expect(prefs.workMode).toBe('remote');

    const skill = userSkillSchema.parse({
      skillName: 'TypeScript',
      proficiencyLevel: 'expert',
    });
    expect(skill.proficiencyLevel).toBe('expert');

    expect(
      updateUserSkillSchema.parse({
        proficiencyLevel: 'advanced',
        evidence: 'Led migration across 4 services',
      }).proficiencyLevel,
    ).toBe('advanced');

    expect(skillCatalogQuerySchema.parse({})).toEqual({ q: '', limit: 20 });
    expect(skillCatalogQuerySchema.parse({ q: 'react', limit: '10' })).toEqual({
      q: 'react',
      limit: 10,
    });
  });

  it('validates experience, education, and career search settings date and range rules', () => {
    const currentExp = experienceSchema.parse({
      company: 'Vercel',
      title: 'Senior Frontend Engineer',
      startDate: '2023-01-01',
      isCurrent: true,
    });
    expect(currentExp.isCurrent).toBe(true);

    const pastExp = experienceSchema.parse({
      company: 'Acme',
      title: 'Engineer',
      startDate: '2020-01-01',
      endDate: '2022-06-01',
      isCurrent: false,
    });
    expect(pastExp.endDate).toBe('2022-06-01');

    expect(() =>
      experienceSchema.parse({
        company: 'Acme',
        title: 'Engineer',
        startDate: '2023-01-01',
        endDate: '2022-01-01',
        isCurrent: false,
      }),
    ).toThrow(/End date/);

    expect(() =>
      experienceSchema.parse({
        company: 'Acme',
        title: 'Engineer',
        startDate: 'not-a-date',
      }),
    ).toThrow(/Invalid ISO date/);

    expect(
      educationSchema.parse({
        institution: 'McGill University',
        degree: 'B.Eng.',
        fieldOfStudy: 'Software Engineering',
        startDate: '2015-09-01',
        endDate: '2019-05-01',
      }).institution,
    ).toBe('McGill University');

    expect(
      educationSchema.parse({
        institution: 'W3C',
        degree: 'WCAG CPACC Certification',
      }).startDate,
    ).toBeUndefined();

    expect(() =>
      educationSchema.parse({
        institution: 'McGill',
        degree: 'B.Eng.',
        startDate: '2020-01-01',
        endDate: '2019-01-01',
      }),
    ).toThrow(/End date/);

    expect(
      searchSettingsSchema.parse({
        includeRemoteWorldwide: true,
        minSalary: 120000,
        maxSalary: 160000,
        currency: 'CAD',
        aiOutputLocale: 'fr',
      }).currency,
    ).toBe('CAD');

    expect(searchSettingsSchema.parse({ minSalary: 100000 }).maxSalary).toBeUndefined();

    expect(() =>
      searchSettingsSchema.parse({ minSalary: 160000, maxSalary: 120000 }),
    ).toThrow(/Maximum salary/);
  });

  it('validates account password change, Law 25 privacy toggle, and account deletion confirmation', () => {
    expect(
      changePasswordSchema.parse({
        currentPassword: 'OldPassword123!',
        newPassword: 'BrandNewPassword123!',
      }).newPassword,
    ).toBe('BrandNewPassword123!');
    expect(() =>
      changePasswordSchema.parse({
        currentPassword: 'OldPassword123!',
        newPassword: 'short',
      }),
    ).toThrow();

    expect(
      privacySettingsSchema.parse({ piiRedactionEnabled: true })
        .piiRedactionEnabled,
    ).toBe(true);

    expect(
      deleteAccountSchema.parse({ confirmation: 'DELETE' }).confirmation,
    ).toBe('DELETE');
    expect(() =>
      deleteAccountSchema.parse({ confirmation: 'delete' }),
    ).toThrow();
  });
});
