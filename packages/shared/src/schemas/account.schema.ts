import { z } from 'zod';
import { AUTH_LIMITS } from '../constants/index.js';

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(AUTH_LIMITS.PASSWORD_MIN_LENGTH)
    .max(AUTH_LIMITS.PASSWORD_MAX_LENGTH),
});

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;

export const privacySettingsSchema = z.object({
  piiRedactionEnabled: z.boolean(),
});

export type PrivacySettingsDto = z.infer<typeof privacySettingsSchema>;

export const deleteAccountSchema = z.object({
  confirmation: z.literal('DELETE'),
});

export type DeleteAccountDto = z.infer<typeof deleteAccountSchema>;
