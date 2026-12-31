import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const DEFAULT_FROM = 'ZenVTU <noreply@zenvtu.com>';

export type EmailOtpPurpose =
  | 'register'
  | 'login'
  | 'reset_password'
  | 'reset_pin'
  | 'change_email';

const PURPOSE_TEXT: Record<EmailOtpPurpose, string> = {
  register: 'verify your email',
  login: 'sign in',
  reset_password: 'reset your password',
  reset_pin: 'reset your transaction PIN',
  change_email: 'confirm your new email address',
};

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  /** Send a 6-digit verification code to an email address. */
  async sendOtpCode(input: {
    to: string;
    code: string;
    purpose: EmailOtpPurpose;
    brandName: string;
  }): Promise<void> {
    const action = PURPOSE_TEXT[input.purpose];
    const subject = `${input.brandName} code: ${input.code}`;
    const text =
      `Your ${input.brandName} code is ${input.code}. ` +
      `Use it to ${action}. The code is valid for 5 minutes. ` +
      `If you did not ask for this code, ignore this email. ` +
      `Powered by Elite Edutech Systems.`;
    const html =
      `<p>Your ${escapeHtml(input.brandName)} code is <strong>${input.code}</strong>.</p>` +
      `<p>Use it to ${escapeHtml(action)}. The code is valid for 5 minutes.</p>` +
      `<p>If you did not ask for this code, ignore this email.</p>` +
      `<p>Powered by Elite Edutech Systems.</p>`;

    if (process.env.NODE_ENV !== 'production') {
      this.logger.log(`OTP email for ${input.to} (${input.purpose}): ${input.code}`);
    }

    await this.send(input.to, subject, text, html);
  }

  async send(to: string, subject: string, text: string, html?: string): Promise<void> {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;

    if (!apiKey) {
      if (process.env.NODE_ENV !== 'production') {
        this.logger.log(`[Email dev] To: ${to} | Subject: ${subject} | ${text}`);
        return;
      }
      this.logger.error('Email provider is not configured. Set RESEND_API_KEY to send emails.');
      throw new ServiceUnavailableException(
        'Email sending is not configured. Please contact support.',
      );
    }

    let res: Response;
    try {
      res = await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject,
          text,
          ...(html ? { html } : {}),
        }),
      });
    } catch (err) {
      this.logger.error(`Email request failed: ${(err as Error).message}`);
      throw new ServiceUnavailableException('Could not send email. Please try again.');
    }

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      this.logger.error(`Email provider failed (${res.status}): ${body.slice(0, 200)}`);
      throw new ServiceUnavailableException('Could not send email. Please try again.');
    }
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
