import { Injectable, BadRequestException, ServiceUnavailableException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as crypto from 'crypto';
import { ZENVTU_BRAND, type ApiBrand } from '../../common/brand';

const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 3;

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(private readonly prisma: PrismaService) {}

  async generateAndSend(
    phone: string,
    purpose: 'register' | 'login' | 'reset_password' | 'reset_pin',
    brand: ApiBrand = ZENVTU_BRAND,
  ): Promise<void> {
    // Invalidate any existing OTPs for this phone+purpose
    await this.prisma.otpCode.updateMany({
      where: { phone, purpose, usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = this.hashCode(code);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await this.prisma.otpCode.create({
      data: { phone, code: codeHash, purpose, expiresAt },
    });

    // In production: send via SMS provider (Termii, etc.)
    // In dev: log to console (never log in production)
    if (process.env.NODE_ENV !== 'production') {
      this.logger.log(`OTP for ${phone} (${purpose}): ${code}`);
    } else {
      await this.sendSms(
        phone,
        `Your ${brand.name} code: ${code}. Valid for 5 minutes. Powered by Elite Edutech Systems.`,
        brand.senderId,
      );
    }
  }

  async verify(
    phone: string,
    code: string,
    purpose: 'register' | 'login' | 'reset_password' | 'reset_pin',
  ): Promise<void> {
    const otpRecord = await this.prisma.otpCode.findFirst({
      where: { phone, purpose, usedAt: null },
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
