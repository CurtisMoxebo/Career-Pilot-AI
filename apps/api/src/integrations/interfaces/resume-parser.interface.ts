export interface IResumeParser {
  readonly parserName: string;
  supports(mimeType: string): boolean;
  extractText(buffer: Buffer): Promise<string>;
}
