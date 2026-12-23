import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDailyRotatingFileWriter } from '../rotating-file-writer.js';

describe('createDailyRotatingFileWriter', () => {
  it('writes daily log lines and prunes expired log files past retentionDays', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'careerpilot-logs-'));
    try {
      await writeFile(
        path.join(tempDir, 'careerpilot-2026-10-01.log'),
        'old-log\n',
        'utf8',
      );
      await writeFile(
        path.join(tempDir, 'careerpilot-2026-12-20.log'),
        'recent-log\n',
        'utf8',
      );
      await writeFile(path.join(tempDir, 'unrelated.txt'), 'keep\n', 'utf8');

      const fixedNow = new Date('2026-12-23T15:00:00.000Z');
      const writer = createDailyRotatingFileWriter({
        logDir: tempDir,
        retentionDays: 30,
        now: () => fixedNow,
      });

      writer('{"level":"info","message":"first"}');
      writer('{"level":"info","message":"second"}');

      const files = (await readdir(tempDir)).sort();
      expect(files).toEqual([
        'careerpilot-2026-12-20.log',
        'careerpilot-2026-12-23.log',
        'unrelated.txt',
      ]);

      const content = await readFile(
        path.join(tempDir, 'careerpilot-2026-12-23.log'),
        'utf8',
      );
      expect(content).toContain('"first"');
      expect(content).toContain('"second"');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
