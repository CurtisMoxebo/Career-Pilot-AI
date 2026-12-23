import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ERROR_CODES } from '@careerpilot/shared';
import {
  ConsoleEmailService,
  DatabaseTaskQueue,
  GeminiAIProvider,
  LocalPrivateFileStorage,
  MariaDbJobSearchProvider,
  MockAIProvider,
  ScryptPasswordHasher,
  StructuredLogger,
  TxtResumeParser,
} from '../index.js';

describe('default pluggable adapters', () => {
  it('redacts sensitive metadata fields and respects log level filtering', () => {
    const lines: string[] = [];
    const logger = new StructuredLogger({
      level: 'info',
      writer: (line) => lines.push(line),
    });

    logger.debug('ignored debug');
    logger.info('login attempt', {
      userId: 'u1',
      password: 'secret',
      nested: { authorization: 'Bearer abc', safe: true },
    });
    logger.warn('rate limit warning');
    logger.error('unexpected error');

    expect(lines).toHaveLength(3);
    const parsed = JSON.parse(lines[0]!) as {
      meta: { password: string; nested: { authorization: string; safe: boolean } };
    };
    expect(parsed.meta.password).toBe('[REDACTED]');
    expect(parsed.meta.nested.authorization).toBe('[REDACTED]');
    expect(parsed.meta.nested.safe).toBe(true);
  });

  it('hashes and verifies passwords with ScryptPasswordHasher', async () => {
    const hasher = new ScryptPasswordHasher();
    const hashed = await hasher.hash('CareerPilot2026!');

    expect(await hasher.verify('CareerPilot2026!', hashed)).toBe(true);
    expect(await hasher.verify('WrongPassword!', hashed)).toBe(false);
    expect(await hasher.verify('any', 'invalid-format')).toBe(false);
  });

  it('saves, reads, deletes files privately and blocks path traversal', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'careerpilot-fs-'));
    try {
      const storage = new LocalPrivateFileStorage(tempDir);
      const key = await storage.save(Buffer.from('hello resume'), {
        originalFileName: 'cv.txt',
        mimeType: 'text/plain',
        userId: 'user-1',
      });

      const content = await storage.read(key);
      expect(content.toString('utf8')).toBe('hello resume');

      await storage.delete(key);
      await storage.delete(key); // idempotent on missing file

      await expect(storage.read('../secret.txt')).rejects.toThrow(
        /Invalid storage key/,
      );
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('extracts plain text resumes and dispatches console emails', async () => {
    const parser = new TxtResumeParser();
    expect(parser.supports('text/plain')).toBe(true);
    expect(parser.supports('application/pdf')).toBe(false);
    expect(await parser.extractText(Buffer.from('Line 1\r\nLine 2  '))).toBe(
      'Line 1\nLine 2',
    );

    const lines: string[] = [];
    const logger = new StructuredLogger({
      level: 'info',
      writer: (line) => lines.push(line),
    });
    const email = new ConsoleEmailService(logger);
    await email.sendTemplate({
      to: 'elena@example.org',
      templateKey: 'password_reset',
      locale: 'fr',
      variables: { link: 'https://example.org/reset' },
    });
    expect(lines[0]).toContain('password_reset');
  });

  it('handles structured JSON, text generation, retries, and invalid JSON in GeminiAIProvider', async () => {
    const schema = z.object({ score: z.number() });
    let calls = 0;
    const mockFetch = vi.fn(async () => {
      calls++;
      if (calls === 1) {
        return new Response('rate limited', { status: 429 });
      }
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"score": 94}' }] } }],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const provider = new GeminiAIProvider({
      apiKey: 'test-key',
      modelName: 'gemini-2.5-flash',
      timeoutMs: 5000,
      maxRetries: 1,
      fetchImpl: mockFetch,
    });

    const structured = await provider.generateStructured(
      { systemInstruction: 'Score resume', userContent: 'Resume text' },
      schema,
      'fr',
    );
    expect(structured).toEqual({ score: 94 });
    expect(calls).toBe(2);

    const textRes = await provider.generateText(
      { systemInstruction: 'Draft', userContent: 'Hello' },
      'en',
    );
    expect(textRes.modelVersion).toBe('gemini-2.5-flash');

    const badJsonFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'not-json' }] } }],
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const badProvider = new GeminiAIProvider({
      apiKey: 'test-key',
      modelName: 'gemini-2.5-flash',
      timeoutMs: 5000,
      maxRetries: 0,
      fetchImpl: badJsonFetch,
    });
    await expect(
      badProvider.generateStructured(
        { systemInstruction: 'x', userContent: 'y' },
        schema,
        'en',
      ),
    ).rejects.toThrow(ERROR_CODES.AI_INVALID_RESPONSE);

    const mockAi = new MockAIProvider();
    expect(
      await mockAi.generateStructured(
        { systemInstruction: 'x', userContent: '{"score": 88}' },
        schema,
      ),
    ).toEqual({ score: 88 });
    expect(
      (await mockAi.generateText({ systemInstruction: 'x', userContent: 'hi' }, 'fr'))
        .text,
    ).toBe('[mock:fr] hi');
  });

  it('delegates DatabaseTaskQueue and MariaDbJobSearchProvider to Prisma cleanly', async () => {
    const fakePrisma = {
      backgroundTask: {
        create: vi.fn(async () => ({ id: 'task-1' })),
        findUnique: vi.fn(async () => ({
          id: 'task-1',
          taskType: 'resume_analyze',
          status: 'queued',
          attempts: 0,
          errorMessage: null,
        })),
      },
      job: {
        findMany: vi.fn(async () => []),
        count: vi.fn(async () => 0),
      },
    } as unknown as PrismaClient;

    const queue = new DatabaseTaskQueue(fakePrisma);
    const taskId = await queue.enqueue('resume_analyze', { resumeId: 'r1' });
    expect(taskId).toBe('task-1');
    expect((await queue.getStatus('task-1'))?.status).toBe('queued');

    const search = new MariaDbJobSearchProvider(fakePrisma);
    const res = await search.search({
      q: 'TypeScript',
      location: 'Montreal',
      workMode: 'remote',
      seniorityLevel: 'staff',
      savedOnly: true,
      userId: 'u1',
      page: 1,
      limit: 20,
    });
    expect(res.total).toBe(0);
    expect(fakePrisma.job.findMany).toHaveBeenCalledOnce();
  });
});
