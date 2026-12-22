import { z } from 'zod';
import {
  DEFAULT_LOCALE,
  DEFAULT_THEME,
  PAGINATION_DEFAULTS,
  SUPPORTED_LOCALES,
  SUPPORTED_THEMES,
} from '../constants/index.js';

export const localeSchema = z.enum(SUPPORTED_LOCALES).default(DEFAULT_LOCALE);
export const themeModeSchema = z.enum(SUPPORTED_THEMES).default(DEFAULT_THEME);

export const paginationQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(PAGINATION_DEFAULTS.DEFAULT_PAGE),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(PAGINATION_DEFAULTS.MAX_LIMIT)
    .default(PAGINATION_DEFAULTS.DEFAULT_LIMIT),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const uiPreferencesSchema = z.object({
  preferredLocale: z.enum(SUPPORTED_LOCALES).optional(),
  preferredTheme: z.enum(SUPPORTED_THEMES).optional(),
});

export type UiPreferencesDto = z.infer<typeof uiPreferencesSchema>;
