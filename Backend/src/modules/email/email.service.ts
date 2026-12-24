import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter;
  private readonly developmentFallback =
    process.env.NODE_ENV !== 'production' &&
    process.env.EMAIL_DEV_LOG_ON_FAILURE === 'true';

  constructor() {
    const host = process.env.EMAIL_HOST;
    const smtpDebug =
      process.env.NODE_ENV !== 'production' &&
      process.env.EMAIL_SMTP_DEBUG === 'true';
    const secure = process.env.EMAIL_SECURE === 'true';

    this.transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.EMAIL_PORT ?? 587),
      secure,
      requireTLS: !secure,
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASSWORD },
      pool: true,
      maxConnections: Number(process.env.EMAIL_MAX_CONNECTIONS ?? 3),
      maxMessages: Number(process.env.EMAIL_MAX_MESSAGES ?? 100),
      connectionTimeout: Number(
        process.env.EMAIL_CONNECTION_TIMEOUT_MS ?? 7000,
      ),
      greetingTimeout: Number(process.env.EMAIL_GREETING_TIMEOUT_MS ?? 7000),
      socketTimeout: Number(process.env.EMAIL_SOCKET_TIMEOUT_MS ?? 15000),
      tls: {
        servername: host,
        minVersion: 'TLSv1.2',
      },
      logger: smtpDebug,
      debug: smtpDebug,
    });
  }

  async send(
    to: string,
    template: { subject: string; text: string; html: string },
    options?: { requireDelivery?: boolean },
  ): Promise<boolean> {
    const maskedRecipient = to.replace(/(^.).*(@.*$)/, '$1***$2');
    try {
      const result = await this.transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to,
        ...template,
      });
      if (!result.accepted?.length) {
        throw new Error('SMTP server did not accept the recipient');
      }
      this.logger.log(`Email delivered to ${maskedRecipient}`);
      return true;
    } catch (error) {
      this.logger.error(
        `Email delivery failed to ${maskedRecipient}`,
        error instanceof Error ? error.stack : undefined,
      );

      if (this.developmentFallback) {
        this.logger.warn(
          `DEVELOPMENT EMAIL FALLBACK for ${maskedRecipient}. This message was not sent; use the content below for local testing.`,
        );
        this.logger.log(`Subject: ${template.subject}`);
        this.logger.log(template.text);
        return !options?.requireDelivery;
      }

      return false;
    }
  }
}
