import { describe, expect, it } from 'vitest';
import {
  careerPreferenceSchema,
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  paginationQuerySchema,
  privacySettingsSchema,
  registerSchema,
  resetPasswordSchema,
  uiPreferencesSchema,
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
