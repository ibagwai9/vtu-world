import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as crypto from 'crypto';

const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 3;

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(private readonly prisma: PrismaService) {}

  async generateAndSend(
    phone: string,
    purpose: 'register' | 'login' | 'reset_password',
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
      await this.sendSms(phone, `Your VTU Platform code: ${code}. Valid for 5 minutes.`);
    }
  }

  async verify(
    phone: string,
    code: string,
    purpose: 'register' | 'login' | 'reset_password',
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

  private async sendSms(phone: string, message: string): Promise<void> {
    // TODO: integrate Termii or other SMS provider
    // const apiKey = process.env.TERMII_API_KEY;
    this.logger.log(`[SMS] To: ${phone} | Message: ${message}`);
  }
}
