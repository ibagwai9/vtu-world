import { Injectable, BadRequestException, ServiceUnavailableException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService, type EmailOtpPurpose } from '../../common/email.service';
import * as crypto from 'crypto';
import { ZENVTU_BRAND, type ApiBrand } from '../../common/brand';

const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 3;

export type OtpPurpose = EmailOtpPurpose;

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  /** Normalise an identifier: emails are case-insensitive and stored lower-case. */
  normalizeIdentifier(identifier: string): string {
    const trimmed = identifier.trim();
    return trimmed.includes('@') ? trimmed.toLowerCase() : trimmed;
  }

  async generateAndSend(
    phone: string,
    purpose: OtpPurpose,
    brand: ApiBrand = ZENVTU_BRAND,
  ): Promise<void> {
    const target = this.normalizeIdentifier(phone);

    // Invalidate any existing OTPs for this phone+purpose
    await this.prisma.otpCode.updateMany({
      where: { phone: target, purpose, usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = this.generateCode();
    const expiresAt = this.createExpiry();

    await this.prisma.otpCode.create({
      data: { phone: target, code: this.hashCode(code), purpose, expiresAt },
    });

    // In production: send via SMS provider (Termii, etc.)
    // In dev: log to console (never log in production)
    if (process.env.NODE_ENV !== 'production') {
      this.logger.log(`OTP for ${target} (${purpose}): ${code}`);
    } else {
      await this.sendSms(
        target,
        `Your ${brand.name} code: ${code}. Valid for 5 minutes. Powered by Elite Edutech Systems.`,
        brand.senderId,
      );
    }
  }

  /** Create an OTP for an email address and send it by email. */
  async generateAndSendEmail(
    email: string,
    purpose: OtpPurpose,
    brand: ApiBrand = ZENVTU_BRAND,
  ): Promise<void> {
    const target = this.normalizeIdentifier(email);

    await this.prisma.otpCode.updateMany({
      where: { phone: target, purpose, usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = this.generateCode();
    const expiresAt = this.createExpiry();

    const record = await this.prisma.otpCode.create({
      data: { phone: target, code: this.hashCode(code), purpose, expiresAt },
    });

    try {
      await this.email.sendOtpCode({
        to: target,
        code,
        purpose,
        brandName: brand.name,
      });
    } catch (err) {
      // Never leave a usable code behind when delivery fails.
      await this.prisma.otpCode
        .update({ where: { id: record.id }, data: { usedAt: new Date() } })
        .catch(() => undefined);
      throw err;
    }
  }

  async verify(identifier: string, code: string, purpose: OtpPurpose): Promise<void> {
    const target = this.normalizeIdentifier(identifier);
    const otpRecord = await this.prisma.otpCode.findFirst({
      where: { phone: target, purpose, usedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      throw new BadRequestException('No pending OTP found. Please request a new code.');
    }

    if (new Date() > otpRecord.expiresAt) {
      throw new BadRequestException('OTP has expired. Please request a new code.');
    }

    if (otpRecord.attempts >= MAX_ATTEMPTS) {
      throw new BadRequestException('Too many attempts. Please request a new code.');
    }

    const codeHash = this.hashCode(code);
    if (codeHash !== otpRecord.code) {
      // Increment attempts
      await this.prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('Invalid OTP code.');
    }

    // Mark as used
    await this.prisma.otpCode.update({
      where: { id: otpRecord.id },
      data: { usedAt: new Date() },
    });
  }

  /**
   * Verify a code against any of several identifiers (for example phone or email).
   * Used by the PIN reset flow, where the user may receive the code on either channel.
   */
  async verifyAny(identifiers: string[], code: string, purpose: OtpPurpose): Promise<void> {
    const targets = [...new Set(identifiers.map((id) => this.normalizeIdentifier(id)))];
    const records = await this.prisma.otpCode.findMany({
      where: { phone: { in: targets }, purpose, usedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (records.length === 0) {
      throw new BadRequestException('No pending OTP found. Please request a new code.');
    }

    const now = new Date();
    const valid = records.filter(
      (r) => now <= r.expiresAt && r.attempts < MAX_ATTEMPTS,
    );
    if (valid.length === 0) {
      const latest = records[0]!;
      if (now > latest.expiresAt) {
        throw new BadRequestException('OTP has expired. Please request a new code.');
      }
      throw new BadRequestException('Too many attempts. Please request a new code.');
    }

    const codeHash = this.hashCode(code);
    const match = valid.find((r) => r.code === codeHash);
    if (match) {
      await this.prisma.otpCode.update({
        where: { id: match.id },
        data: { usedAt: new Date() },
      });
      return;
    }

    // Increment attempts for the latest code(s) on each identifier.
    for (const record of valid.filter((r) => r.phone === valid[0]!.phone)) {
      await this.prisma.otpCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
    }
    throw new BadRequestException('Invalid OTP code.');
  }

  private generateCode(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  private createExpiry(): Date {
    return new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
  }

  private hashCode(code: string): string {
    return crypto.createHash('sha256').update(code).digest('hex');
  }

  private async sendSms(phone: string, message: string, senderIdOverride?: string): Promise<void> {
    const provider = (process.env.SMS_PROVIDER ?? '').toLowerCase();
    const apiKey = process.env.TERMII_API_KEY;

    if (provider === 'termii' && apiKey) {
      const senderId = senderIdOverride ?? process.env.TERMII_SENDER_ID ?? 'ZenVTU';
      let res: Response;
      try {
        res = await fetch('https://api.ng.termii.com/api/sms/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: this.toInternationalPhone(phone),
            from: senderId,
            sms: message,
            type: 'plain',
            channel: 'generic',
            api_key: apiKey,
          }),
        });
      } catch (err) {
        this.logger.error(`Termii SMS request failed: ${(err as Error).message}`);
        throw new ServiceUnavailableException('Could not send verification code. Please try again.');
      }

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        this.logger.error(`Termii SMS failed (${res.status}): ${body.slice(0, 200)}`);
        throw new ServiceUnavailableException('Could not send verification code. Please try again.');
      }

      return;
    }

    if (process.env.NODE_ENV === 'production') {
      this.logger.warn(
        'SMS provider is not configured. Set SMS_PROVIDER=termii and TERMII_API_KEY to send OTP codes.',
      );
      return;
    }

    this.logger.log(`[SMS dev] To: ${phone} | Message: ${message}`);
  }

  /** Termii expects Nigerian numbers in international format, e.g. 2348012345678. */
  private toInternationalPhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('234')) return digits;
    if (digits.startsWith('0')) return `234${digits.slice(1)}`;
    return digits;
  }
}
