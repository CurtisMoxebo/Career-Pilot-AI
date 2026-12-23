import {
  appendFileSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
} from 'node:fs';
import path from 'node:path';

export interface DailyRotatingWriterOptions {
  readonly logDir: string;
  readonly retentionDays: number;
  readonly filePrefix?: string;
  readonly now?: () => Date;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function createDailyRotatingFileWriter(
  options: DailyRotatingWriterOptions,
): (line: string) => void {
  const resolvedDir = path.resolve(options.logDir);
  const prefix = options.filePrefix ?? 'careerpilot';
  const getNow = options.now ?? (() => new Date());
  let lastPrunedDate = '';

  const pruneOldFiles = (currentDate: Date): void => {
    const today = formatUtcDate(currentDate);
    if (lastPrunedDate === today) return;
    lastPrunedDate = today;

    const cutoffMs = currentDate.getTime() - options.retentionDays * MS_PER_DAY;
    const pattern = new RegExp(`^${prefix}-(\\d{4}-\\d{2}-\\d{2})\\.log$`);

    for (const entry of readdirSync(resolvedDir)) {
      const match = pattern.exec(entry);
      if (!match?.[1]) continue;
      const fileTime = Date.parse(`${match[1]}T00:00:00.000Z`);
      if (!Number.isNaN(fileTime) && fileTime < cutoffMs) {
        try {
          unlinkSync(path.join(resolvedDir, entry));
        } catch {
          // Ignore already-removed log files
        }
      }
    }
  };

  return (line: string): void => {
    const now = getNow();
    mkdirSync(resolvedDir, { recursive: true });
    const filePath = path.join(resolvedDir, `${prefix}-${formatUtcDate(now)}.log`);
    appendFileSync(filePath, `${line}\n`, 'utf8');
    pruneOldFiles(now);
  };
}
