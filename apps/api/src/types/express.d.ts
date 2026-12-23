import type { Locale } from '@careerpilot/shared';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      locale: Locale;
      userId?: string;
    }
  }
}

export {};
