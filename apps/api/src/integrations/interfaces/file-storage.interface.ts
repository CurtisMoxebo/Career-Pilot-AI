export interface StoredFileMeta {
  readonly originalFileName: string;
  readonly mimeType: string;
  readonly userId: string;
}

export interface IFileStorage {
  readonly providerName: string;
  save(buffer: Buffer, metadata: StoredFileMeta): Promise<string>;
  read(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
}
