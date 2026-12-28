import { ERROR_CODES } from '@careerpilot/shared';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  GeminiAIProvider,
  MockAIProvider,
} from '../gemini-ai.adapter.js';

const matchAnalysisSchema = z.object({
  overallScore: z.number().min(0).max(100),
  summary: z.string().min(1),
  missingSkills: z.array(z.string()),
});

function createGeminiResponse(text: string, status = 200): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text }] } }],
    }),
    { status, headers: { 'Content-Type': 'application/json' } },
  );
}

describe('IAIProvider contract tests (GeminiAIProvider & MockAIProvider)', () => {
  it('parses valid structured JSON matching the Zod schema and enforces EN/FR locale directives', async () => {
    const capturedBodies: Array<Record<string, unknown>> = [];
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      capturedBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
      return createGeminiResponse(
        JSON.stringify({
          overallScore: 91,
          summary: 'Excellente correspondance TypeScript et React.',
          missingSkills: ['Kubernetes'],
        }),
      );
    }) as unknown as typeof fetch;

    const provider = new GeminiAIProvider({
      apiKey: 'test-key',
      modelName: 'gemini-2.5-flash',
      timeoutMs: 2000,
      maxRetries: 2,
      fetchImpl,
    });

    const result = await provider.generateStructured(
      {
        systemInstruction: 'Evaluate candidate fit.',
        userContent: 'Resume + JD payload',
        temperature: 0.2,
      },
      matchAnalysisSchema,
      'fr',
    );

    expect(result).toEqual({
      overallScore: 91,
      summary: 'Excellente correspondance TypeScript et React.',
      missingSkills: ['Kubernetes'],
    });
    expect(JSON.stringify(capturedBodies[0])).toContain(
      'Respond strictly in French.',
    );
    expect(JSON.stringify(capturedBodies[0])).toContain('application/json');
  });

  it('rejects malformed JSON and schema-mismatched JSON with AI_INVALID_RESPONSE without retrying', async () => {
    const badJsonFetch = vi.fn(async () =>
      createGeminiResponse('{not valid json'),
    ) as unknown as typeof fetch;

    const provider1 = new GeminiAIProvider({
      apiKey: 'test-key',
      modelName: 'gemini-2.5-flash',
      timeoutMs: 2000,
      maxRetries: 2,
      fetchImpl: badJsonFetch,
    });

    await expect(
      provider1.generateStructured(
        { systemInstruction: 's', userContent: 'u' },
        matchAnalysisSchema,
        'en',
      ),
    ).rejects.toThrow(ERROR_CODES.AI_INVALID_RESPONSE);
    expect(badJsonFetch).toHaveBeenCalledTimes(1);

    const badSchemaFetch = vi.fn(async () =>
      createGeminiResponse(JSON.stringify({ overallScore: 150, summary: '' })),
    ) as unknown as typeof fetch;

    const provider2 = new GeminiAIProvider({
      apiKey: 'test-key',
      modelName: 'gemini-2.5-flash',
      timeoutMs: 2000,
      maxRetries: 2,
      fetchImpl: badSchemaFetch,
    });

    await expect(
      provider2.generateStructured(
        { systemInstruction: 's', userContent: 'u' },
        matchAnalysisSchema,
        'en',
      ),
    ).rejects.toThrow(ERROR_CODES.AI_INVALID_RESPONSE);

    const emptyCandidateFetch = vi.fn(async () =>
      new Response(JSON.stringify({ candidates: [] }), { status: 200 }),
    ) as unknown as typeof fetch;

    const provider3 = new GeminiAIProvider({
      apiKey: 'test-key',
      modelName: 'gemini-2.5-flash',
      timeoutMs: 2000,
      maxRetries: 2,
      fetchImpl: emptyCandidateFetch,
    });

    await expect(
      provider3.generateText(
        { systemInstruction: 's', userContent: 'u' },
        'en',
      ),
    ).rejects.toThrow(ERROR_CODES.AI_INVALID_RESPONSE);
    expect(emptyCandidateFetch).toHaveBeenCalledTimes(1);
  });

  it('retries on HTTP 429 and 5xx transient failures and succeeds on recovery', async () => {
    let calls = 0;
    const fetchImpl = vi.fn(async () => {
      calls += 1;
      if (calls === 1) return new Response('Rate limited', { status: 429 });
      if (calls === 2) return new Response('Upstream error', { status: 503 });
      return createGeminiResponse('Recovered response text');
    }) as unknown as typeof fetch;

    const provider = new GeminiAIProvider({
      apiKey: 'test-key',
      modelName: 'gemini-2.5-flash',
      timeoutMs: 2000,
      maxRetries: 2,
      fetchImpl,
    });

    const res = await provider.generateText(
      { systemInstruction: 'Coach user', userContent: 'Prep question' },
      'en',
    );
    expect(res).toEqual({
      text: 'Recovered response text',
      modelVersion: 'gemini-2.5-flash',
    });
    expect(calls).toBe(3);
  });

  it('throws AI_PROVIDER_UNAVAILABLE after exhausting 429/5xx retries and fails fast on 400/403', async () => {
    const always500 = vi.fn(async () =>
      new Response('Server error', { status: 500 }),
    ) as unknown as typeof fetch;

    const retryProvider = new GeminiAIProvider({
      apiKey: 'test-key',
      modelName: 'gemini-2.5-flash',
      timeoutMs: 2000,
      maxRetries: 2,
      fetchImpl: always500,
    });

    await expect(
      retryProvider.generateText({ systemInstruction: 's', userContent: 'u' }, 'en'),
    ).rejects.toThrow(ERROR_CODES.AI_PROVIDER_UNAVAILABLE);
    expect(always500).toHaveBeenCalledTimes(3);

    const forbidden403 = vi.fn(async () =>
      new Response('Invalid API key', { status: 403 }),
    ) as unknown as typeof fetch;

    const failFastProvider = new GeminiAIProvider({
      apiKey: 'bad-key',
      modelName: 'gemini-2.5-flash',
      timeoutMs: 2000,
      maxRetries: 2,
      fetchImpl: forbidden403,
    });

    await expect(
      failFastProvider.generateText({ systemInstruction: 's', userContent: 'u' }, 'en'),
    ).rejects.toThrow(ERROR_CODES.AI_PROVIDER_UNAVAILABLE);
    expect(forbidden403).toHaveBeenCalledTimes(1);
  });

  it('aborts hung requests after timeoutMs and throws AI_PROVIDER_TIMEOUT once retries are exhausted', async () => {
    const hangingFetch = vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('The operation was aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        }),
    ) as unknown as typeof fetch;

    const provider = new GeminiAIProvider({
      apiKey: 'test-key',
      modelName: 'gemini-2.5-flash',
      timeoutMs: 25,
      maxRetries: 1,
      fetchImpl: hangingFetch,
    });

    await expect(
      provider.generateText({ systemInstruction: 's', userContent: 'u' }, 'en'),
    ).rejects.toThrow(ERROR_CODES.AI_PROVIDER_TIMEOUT);
    expect(hangingFetch).toHaveBeenCalledTimes(2);
  });

  it('verifies MockAIProvider deterministic structured JSON and localized text output', async () => {
    const mock = new MockAIProvider();
    const structured = await mock.generateStructured(
      {
        systemInstruction: 's',
        userContent: JSON.stringify({
          overallScore: 84,
          summary: 'Strong backend match',
          missingSkills: ['GraphQL'],
        }),
      },
      matchAnalysisSchema,
      'en',
    );
    expect(structured.overallScore).toBe(84);

    const text = await mock.generateText(
      { systemInstruction: 's', userContent: 'Bonjour' },
      'fr',
    );
    expect(text).toEqual({
      text: '[mock:fr] Bonjour',
      modelVersion: 'mock-v1',
    });
  });
});
