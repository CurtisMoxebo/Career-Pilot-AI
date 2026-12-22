import { z } from 'zod';
import { AUTH_LIMITS } from '../constants/index.js';

const passwordField = z
  .string()
  .min(AUTH_LIMITS.PASSWORD_MIN_LENGTH)
  .max(AUTH_LIMITS.PASSWORD_MAX_LENGTH);

export const registerSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: passwordField,
  fullName: z.string().trim().min(1).max(120),
  consentAccepted: z.literal(true),
  consentVersion: z.string().trim().min(1).max(32).default('v1.0'),
});

export type RegisterDto = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export type LoginDto = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1),
  newPassword: passwordField,
});

export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
