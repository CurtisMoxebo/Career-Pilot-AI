import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { IFileStorage, StoredFileMeta } from '../interfaces/index.js';

export class LocalPrivateFileStorage implements IFileStorage {
  readonly providerName = 'local';
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = path.resolve(rootDir);
  }

  private resolveSafePath(storageKey: string): string {
    if (
      !storageKey ||
      storageKey.includes('..') ||
      path.isAbsolute(storageKey)
    ) {
      throw new Error('Invalid storage key');
    }
    const resolved = path.resolve(this.rootDir, storageKey);
    if (!resolved.startsWith(this.rootDir + path.sep)) {
      throw new Error('Storage key escapes private storage root');
    }
    return resolved;
  }

  async save(buffer: Buffer, metadata: StoredFileMeta): Promise<string> {
    const ext = path.extname(metadata.originalFileName).toLowerCase() || '.bin';
    const storageKey = `${metadata.userId}_${randomUUID()}${ext}`;
    const targetPath = this.resolveSafePath(storageKey);

    await mkdir(this.rootDir, { recursive: true });
    await writeFile(targetPath, buffer);
    return storageKey;
  }

  async read(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(storageKey);
    return readFile(targetPath);
  }

  async delete(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      await unlink(targetPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }
}
