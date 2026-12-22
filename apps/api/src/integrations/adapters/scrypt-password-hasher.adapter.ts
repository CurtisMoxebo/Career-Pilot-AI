import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { IPasswordHasher } from '../interfaces/index.js';

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;

export class ScryptPasswordHasher implements IPasswordHasher {
  readonly algorithmName = 'scrypt';

  async hash(plainPassword: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const derived = (await scryptAsync(
      plainPassword,
      salt,
      KEY_LENGTH,
    )) as Buffer;
    return `${this.algorithmName}:${salt}:${derived.toString('hex')}`;
  }

  async verify(
    plainPassword: string,
    hashedPassword: string,
  ): Promise<boolean> {
    const parts = hashedPassword.split(':');
    if (parts.length !== 3 || parts[0] !== this.algorithmName) {
      return false;
    }
    const [, salt, storedHex] = parts;
    if (!salt || !storedHex) {
      return false;
    }
    const derived = (await scryptAsync(
      plainPassword,
      salt,
      KEY_LENGTH,
    )) as Buffer;
    const stored = Buffer.from(storedHex, 'hex');
    if (derived.length !== stored.length) {
      return false;
    }
    return timingSafeEqual(derived, stored);
  }
}
