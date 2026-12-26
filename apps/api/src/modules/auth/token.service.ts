import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { ERROR_CODES } from '@careerpilot/shared';
import { AppError } from '../../middleware/app-error.js';

export interface AccessTokenPayload {
  readonly sub: string;
  readonly iat: number;
  readonly exp: number;
}

export interface TokenServiceOptions {
  readonly accessSecret: string;
  readonly accessTtl: string;
  readonly refreshTtl: string;
}

const TTL_UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export function parseDurationMs(ttl: string): number {
  const match = /^(\d+)([smhd])$/.exec(ttl.trim());
  if (!match?.[1] || !match[2]) {
    throw new Error(`Invalid TTL duration: ${ttl}`);
  }
  const amount = Number(match[1]);
  const unitMs = TTL_UNIT_MS[match[2]];
  if (!unitMs || amount <= 0) {
    throw new Error(`Invalid TTL duration: ${ttl}`);
  }
  return amount * unitMs;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padding), 'base64').toString(
    'utf8',
  );
}

export class TokenService {
  private readonly accessTtlMs: number;
  private readonly refreshTtlMs: number;

  constructor(private readonly options: TokenServiceOptions) {
    this.accessTtlMs = parseDurationMs(options.accessTtl);
    this.refreshTtlMs = parseDurationMs(options.refreshTtl);
  }

  getRefreshTtlMs(): number {
    return this.refreshTtlMs;
  }

  signAccessToken(userId: string, nowMs: number = Date.now()): string {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const iat = Math.floor(nowMs / 1000);
    const exp = Math.floor((nowMs + this.accessTtlMs) / 1000);
    const payload = base64UrlEncode(JSON.stringify({ sub: userId, iat, exp }));
    const signingInput = `${header}.${payload}`;
    const signature = base64UrlEncode(
      createHmac('sha256', this.options.accessSecret)
        .update(signingInput)
        .digest(),
    );
    return `${signingInput}.${signature}`;
  }

  verifyAccessToken(
    token: string,
    nowMs: number = Date.now(),
  ): AccessTokenPayload {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Invalid access token',
      );
    }

    const signingInput = `${parts[0]}.${parts[1]}`;
    const expectedSig = base64UrlEncode(
      createHmac('sha256', this.options.accessSecret)
        .update(signingInput)
        .digest(),
    );

    const expectedBuf = Buffer.from(expectedSig);
    const actualBuf = Buffer.from(parts[2]);
    if (
      expectedBuf.length !== actualBuf.length ||
      !timingSafeEqual(expectedBuf, actualBuf)
    ) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Invalid access token signature',
      );
    }

    let decoded: AccessTokenPayload;
    try {
      decoded = JSON.parse(base64UrlDecode(parts[1])) as AccessTokenPayload;
    } catch {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Malformed access token payload',
      );
    }

    if (!decoded.sub || typeof decoded.exp !== 'number') {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_UNAUTHORIZED,
        'Invalid access token claims',
      );
    }

    if (decoded.exp <= Math.floor(nowMs / 1000)) {
      throw AppError.unauthorized(
        ERROR_CODES.AUTH_TOKEN_EXPIRED,
        'Access token expired',
      );
    }

    return decoded;
  }

  generateRefreshToken(): {
    readonly rawToken: string;
    readonly tokenHash: string;
    readonly expiresAt: Date;
  } {
    const rawToken = randomBytes(48).toString('base64url');
    return {
      rawToken,
      tokenHash: this.hashRefreshToken(rawToken),
      expiresAt: new Date(Date.now() + this.refreshTtlMs),
    };
  }

  hashRefreshToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }
}
