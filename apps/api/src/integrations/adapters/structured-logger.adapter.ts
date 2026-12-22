import type { ILogger, LogLevel } from '../interfaces/index.js';

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'cookie',
  'apikey',
  'geminiapikey',
  'secret',
  'extractedtext',
  'rawresume',
]);

export function redactSensitiveMeta(
  input: Record<string, unknown>,
): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else if (
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value)
    ) {
      sanitized[key] = redactSensitiveMeta(value as Record<string, unknown>);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export interface StructuredLoggerOptions {
  readonly level: LogLevel;
  readonly writer?: (line: string) => void;
}

export class StructuredLogger implements ILogger {
  private readonly minPriority: number;
  private readonly writer: (line: string) => void;

  constructor(options: StructuredLoggerOptions) {
    this.minPriority = LEVEL_PRIORITY[options.level];
    this.writer =
      options.writer ?? ((line: string) => process.stdout.write(`${line}\n`));
  }

  private emit(
    level: LogLevel,
    message: string,
    meta?: Record<string, unknown>,
  ): void {
    if (LEVEL_PRIORITY[level] < this.minPriority) return;
    const entry: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      message,
    };
    if (meta) {
      entry.meta = redactSensitiveMeta(meta);
    }
    this.writer(JSON.stringify(entry));
  }

  debug(message: string, meta?: Record<string, unknown>): void {
    this.emit('debug', message, meta);
  }

  info(message: string, meta?: Record<string, unknown>): void {
    this.emit('info', message, meta);
  }

  warn(message: string, meta?: Record<string, unknown>): void {
    this.emit('warn', message, meta);
  }

  error(message: string, meta?: Record<string, unknown>): void {
    this.emit('error', message, meta);
  }
}
