import type { IResumeParser } from '../interfaces/index.js';

export class TxtResumeParser implements IResumeParser {
  readonly parserName = 'txt';

  supports(mimeType: string): boolean {
    return mimeType === 'text/plain';
  }

  async extractText(buffer: Buffer): Promise<string> {
    return buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
  }
}
