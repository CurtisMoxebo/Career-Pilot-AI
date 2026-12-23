import type { Locale } from '@careerpilot/shared';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId: string;
      locale: Locale;
      userId?: string;
    }
  }
}

export {};
