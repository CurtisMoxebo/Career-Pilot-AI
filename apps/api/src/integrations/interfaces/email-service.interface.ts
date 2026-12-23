import type { Locale } from '@careerpilot/shared';

export interface EmailTemplatePayload {
  readonly to: string;
  readonly templateKey: string;
  readonly locale: Locale;
  readonly variables: Record<string, string>;
}

export interface IEmailService {
  readonly providerName: string;
  sendTemplate(payload: EmailTemplatePayload): Promise<void>;
}
