import { ERROR_CODES, type Locale } from '@careerpilot/shared';
import type { ZodType } from 'zod';
import type {
  AITextResponse,
  IAIProvider,
  StructuredPrompt,
  TextPrompt,
} from '../interfaces/index.js';

export interface GeminiProviderOptions {
  readonly apiKey: string;
  readonly modelName: string;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly fetchImpl?: typeof fetch;
}

export class GeminiAIProvider implements IAIProvider {
  readonly providerName = 'gemini';
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: GeminiProviderOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private async requestGemini(
    systemInstruction: string,
    userContent: string,
    locale: Locale,
    expectJson: boolean,
    temperature?: number,
  ): Promise<string> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.options.modelName}:generateContent?key=${encodeURIComponent(this.options.apiKey)}`;
    const localeDirective =
      locale === 'fr'
        ? 'Respond strictly in French.'
        : 'Respond strictly in English.';

    const body = {
      systemInstruction: {
        parts: [{ text: `${systemInstruction}\n${localeDirective}` }],
      },
      contents: [{ role: 'user', parts: [{ text: userContent }] }],
      generationConfig: {
        ...(temperature !== undefined ? { temperature } : {}),
        ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      },
    };

    let lastError: Error | undefined;
    for (let attempt = 0; attempt <= this.options.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.options.timeoutMs);

      try {
        const response = await this.fetchImpl(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (!response.ok) {
          const isRetryable = response.status === 429 || response.status >= 500;
          if (isRetryable && attempt < this.options.maxRetries) {
            continue;
          }
          const httpError = new Error(
            `${ERROR_CODES.AI_PROVIDER_UNAVAILABLE}: Gemini HTTP ${response.status}`,
          );
          httpError.name = isRetryable ? 'RetryableAIError' : 'NonRetryableAIError';
          throw httpError;
        }

        const payload = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
          const emptyError = new Error(
            `${ERROR_CODES.AI_INVALID_RESPONSE}: Empty Gemini response`,
          );
          emptyError.name = 'NonRetryableAIError';
          throw emptyError;
        }
        return text;
      } catch (error) {
        const err = error as Error;
        if (err.name === 'NonRetryableAIError') {
          throw err;
        }
        if (err.name === 'AbortError') {
          lastError = new Error(
            `${ERROR_CODES.AI_PROVIDER_TIMEOUT}: Gemini request timed out`,
          );
        } else {
          lastError = err;
        }
        if (attempt >= this.options.maxRetries) {
          throw lastError;
        }
      } finally {
        clearTimeout(timer);
      }
    }

    throw lastError ?? new Error(ERROR_CODES.AI_PROVIDER_UNAVAILABLE);
  }

  async generateStructured<T>(
    prompt: StructuredPrompt,
    schema: ZodType<T>,
    locale: Locale,
  ): Promise<T> {
    const raw = await this.requestGemini(
      prompt.systemInstruction,
      prompt.userContent,
      locale,
      true,
      prompt.temperature,
    );
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      throw new Error(
        `${ERROR_CODES.AI_INVALID_RESPONSE}: Gemini returned invalid JSON`,
      );
    }

    const validated = schema.safeParse(parsedJson);
    if (!validated.success) {
      throw new Error(
        `${ERROR_CODES.AI_INVALID_RESPONSE}: Gemini JSON failed schema validation`,
      );
    }
    return validated.data;
  }

  async generateText(
    prompt: TextPrompt,
    locale: Locale,
  ): Promise<AITextResponse> {
    const text = await this.requestGemini(
      prompt.systemInstruction,
      prompt.userContent,
      locale,
      false,
      prompt.temperature,
    );
    return { text, modelVersion: this.options.modelName };
  }
}

export class MockAIProvider implements IAIProvider {
  readonly providerName = 'mock';

  async generateStructured<T>(
    prompt: StructuredPrompt,
    schema: ZodType<T>,
  ): Promise<T> {
    return schema.parse(JSON.parse(prompt.userContent));
  }

  async generateText(
    prompt: TextPrompt,
    locale: Locale,
  ): Promise<AITextResponse> {
    return {
      text: `[mock:${locale}] ${prompt.userContent}`,
      modelVersion: 'mock-v1',
    };
  }
}
