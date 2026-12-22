import type {
  EmailTemplatePayload,
  IEmailService,
  ILogger,
} from '../interfaces/index.js';

export class ConsoleEmailService implements IEmailService {
  readonly providerName = 'console';

  constructor(private readonly logger: ILogger) {}

  async sendTemplate(payload: EmailTemplatePayload): Promise<void> {
    this.logger.info('Dispatched email template via console adapter', {
      to: payload.to,
      templateKey: payload.templateKey,
      locale: payload.locale,
    });
  }
}
