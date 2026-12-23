import type { Locale } from '@careerpilot/shared';
import type { ZodType } from 'zod';

export interface StructuredPrompt {
  readonly systemInstruction: string;
  readonly userContent: string;
  readonly temperature?: number;
}

export interface TextPrompt {
  readonly systemInstruction: string;
  readonly userContent: string;
  readonly temperature?: number;
}

export interface AITextResponse {
  readonly text: string;
  readonly modelVersion: string;
}

export interface IAIProvider {
  readonly providerName: string;
  generateStructured<T>(
    prompt: StructuredPrompt,
    schema: ZodType<T>,
    locale: Locale,
  ): Promise<T>;
  generateText(prompt: TextPrompt, locale: Locale): Promise<AITextResponse>;
}
