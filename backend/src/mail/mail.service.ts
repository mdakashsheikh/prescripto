import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import type { AppConfig } from '../config/env.js';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter | null;
  private readonly from: string;

  constructor(@Inject(ConfigService) config: AppConfig) {
    const url = config.get('SMTP_URL', { infer: true });
    this.transport = url ? createTransport(url) : null;
    this.from = config.get('MAIL_FROM', { infer: true });
    if (!url) this.logger.warn('SMTP_URL is empty: no email will be sent');
  }

  /** Sends in the background: a mail problem must not undo a booking. */
  send(to: string, subject: string, text: string) {
    if (!this.transport) {
      // Contains login links, so never into production logs
      if (process.env.NODE_ENV !== 'production') {
        this.logger.log(`Email to ${to}\n${subject}\n\n${text}`);
      }
      return;
    }
    this.transport
      .sendMail({ from: this.from, to, subject, text })
      .catch((error: unknown) => {
        this.logger.error(`Could not send "${subject}": ${String(error)}`);
      });
  }
}
