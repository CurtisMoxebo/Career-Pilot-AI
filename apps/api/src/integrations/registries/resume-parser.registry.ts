import { ERROR_CODES } from '@careerpilot/shared';
import type { IResumeParser } from '../interfaces/index.js';

export class ResumeParserRegistry {
  private readonly parsers: IResumeParser[] = [];

  register(parser: IResumeParser): void {
    this.parsers.push(parser);
  }

  supports(mimeType: string): boolean {
    return this.parsers.some((parser) => parser.supports(mimeType));
  }

  async extract(buffer: Buffer, mimeType: string): Promise<string> {
    const parser = this.parsers.find((candidate) => candidate.supports(mimeType));
    if (!parser) {
      throw new Error(
        `${ERROR_CODES.RESUME_INVALID_FILE_TYPE}: No resume parser registered for ${mimeType}`,
      );
    }
    return parser.extractText(buffer);
  }

  listParsers(): readonly string[] {
    return this.parsers.map((parser) => parser.parserName);
  }
}
