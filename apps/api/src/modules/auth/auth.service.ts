import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { OtpService } from './otp.service';
import { TokenService, IssuedTokens } from './token.service';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomUUID } from 'crypto';
import type { RegisterDto } from './dto/register.dto';
import type { OtpVerifyDto } from './dto/otp.dto';
import type { LoginDto, RefreshTokenDto } from './dto/login.dto';
import type { SetPinDto, ChangePinDto, VerifyPinDto, VerifyPinResetDto, ResetPinDto } from './dto/pin.dto';
import type { ResetPasswordDto } from './dto/reset-password.dto';
import type { UserProfile } from '@vtu/shared-types';
import { ZENVTU_BRAND, type ApiBrand } from '../../common/brand';

const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCKOUT_MINUTES = 15;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
    private readonly jwt: JwtService,
  ) {}

  async register(
    dto: RegisterDto,
    deviceId?: string,
    deviceName?: string,
    ipAddress?: string,
    brand: ApiBrand = ZENVTU_BRAND,
  ): Promise<{ message: string } | (IssuedTokens & { user: UserProfile })> {
    // Check phone uniqueness
    const exists = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (exists) {
      throw new ConflictException('An account with this phone number already exists');
    }

    const passwordHash = await argon2.hash(dto.password);

    let createdUser: { id: string; phone: string } | null = null;

    // Create user + wallet in ONE transaction (DBA rule)
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { phone: dto.phone, passwordHash },
      });
      createdUser = { id: user.id, phone: user.phone };

      await tx.wallet.create({
        data: { userId: user.id, balanceKobo: BigInt(0) },
      });

      // Handle referral code
      if (dto.referralCode) {
        const referrer = await tx.user.findFirst({
          where: { phone: dto.referralCode }, // referral code = referrer's phone simplified
        });
        if (referrer) {
          await tx.referral.create({
            data: {
              referrerId: referrer.id,
              referredId: user.id,
              code: dto.referralCode,
              status: 'pending',
            },
          });
        }
      }
    });

    // In development: skip OTP, issue tokens directly
    if (process.env.NODE_ENV !== 'production') {
      const tokens = await this.tokens.issueTokens(
        createdUser!,
        deviceId ?? 'dev-device',
        deviceName ?? 'Dev Client',
        ipAddress,
      );

      const user = await this.prisma.user.findUniqueOrThrow({
        where: { id: createdUser!.id },
        include: { roleAssignments: { include: { role: true } } },
      });

      return {
        ...tokens,
        user: this.toUserProfile(user),
      };
    }

    // Production: send OTP for phone verification. The account already exists, so
    // keep the response successful even if the SMS fails; the user can resend the code.
    try {
      await this.otp.generateAndSend(dto.phone, 'register', brand);
    } catch (err) {
      this.logger.error(
        `Failed to send registration OTP for ${dto.phone}: ${(err as Error).message}`,
      );
    }

    return { message: 'Account created. Please verify your phone number.' };
  }

  async verifyOtp(
    dto: OtpVerifyDto,
    deviceId?: string,
    deviceName?: string,
    ipAddress?: string,
  ): Promise<(IssuedTokens & { user: UserProfile }) | { message: string; resetToken?: string }> {
    await this.otp.verify(dto.phone, dto.code, dto.purpose);

    if (dto.purpose === 'reset_password') {
      const user = await this.prisma.user.findUnique({
        where: { phone: dto.phone },
        select: { id: true, phone: true, isSuspended: true },
      });
      if (!user) {
        throw new BadRequestException('No account found for this phone number');
      }
      if (user.isSuspended) {
        throw new ForbiddenException(
          'Your account has been suspended. Please contact support.',
        );
      }
      const resetToken = this.jwt.sign(
        { sub: user.id, phone: user.phone, purpose: 'password_reset', jti: randomUUID() },
        { secret: this.resetTokenSecret(), expiresIn: '10m' },
      );
      return {
        message: 'Code verified. You can now set a new password.',
        resetToken,
      };
    }

    const user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
      include: { roleAssignments: { include: { role: true } } },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid phone number or password');
    }
    if (user.isSuspended) {
      throw new ForbiddenException(
        'Your account has been suspended. Please contact support.',
      );
    }

    const verifiedUser =
      dto.purpose === 'register' && !user.phoneVerified
        ? await this.prisma.user.update({
            where: { id: user.id },
            data: { phoneVerified: true, phoneVerifiedAt: new Date() },
          })
        : user;

    const issued = await this.tokens.issueTokens(
      { id: verifiedUser.id, phone: verifiedUser.phone },
      deviceId ?? 'web',
      deviceName ?? 'Web Client',
      ipAddress,
    );

    return {
      ...issued,
      user: this.toUserProfile(verifiedUser),
    };
  }

  async login(
    dto: LoginDto,
    ipAddress?: string,
  ): Promise<IssuedTokens & { user: UserProfile }> {
    const user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
      include: { roleAssignments: { include: { role: true } } },
    });

    if (!user) {
      // Constant-time response to prevent user enumeration
      await argon2.hash('dummy_password');
      throw new UnauthorizedException('Invalid phone number or password');
    }

    if (user.isSuspended) {
      throw new ForbiddenException('Your account has been suspended. Please contact support.');
    }

    const passwordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid phone number or password');
    }

    // Update last login
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const issued = await this.tokens.issueTokens(
      { id: user.id, phone: user.phone },
      dto.deviceId,
      dto.deviceName,
      ipAddress,
    );

    return {
      ...issued,
      user: this.toUserProfile(user),
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    let payload: { sub?: string; phone?: string; purpose?: string };
    try {
      payload = this.jwt.verify(dto.resetToken, { secret: this.resetTokenSecret() });
    } catch {
      throw new BadRequestException(
        'Reset link is invalid or expired. Please request a new code.',
      );
    }

    if (payload.purpose !== 'password_reset' || payload.phone !== dto.phone || !payload.sub) {
      throw new BadRequestException(
        'Reset link is invalid or expired. Please request a new code.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, phone: true, isSuspended: true },
    });
    if (!user || user.phone !== dto.phone) {
      throw new BadRequestException(
        'Reset link is invalid or expired. Please request a new code.',
      );
    }
    if (user.isSuspended) {
      throw new ForbiddenException(
        'Your account has been suspended. Please contact support.',
      );
    }

    const passwordHash = await argon2.hash(dto.password);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    // Sign out all existing sessions after a password reset
    await this.tokens.revokeFamily(user.id);

    return { message: 'Password updated. You can now sign in.' };
  }

  private resetTokenSecret(): string {
    const base = process.env.JWT_SECRET ?? 'CHANGE_THIS_IN_PRODUCTION';
    return `${base}:password_reset`;
  }

  private pinResetSecret(): string {
    const base = process.env.JWT_SECRET ?? 'CHANGE_THIS_IN_PRODUCTION';
    return `${base}:pin_reset`;
  }

  /** Send a reset-PIN OTP to the signed-in user's own phone number. */
  async requestPinReset(
    userId: string,
    brand: ApiBrand = ZENVTU_BRAND,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true, isSuspended: true },
    });
    if (!user) throw new BadRequestException('Account not found');
    if (user.isSuspended) {
      throw new ForbiddenException('Your account has been suspended. Please contact support.');
    }
    await this.otp.generateAndSend(user.phone, 'reset_pin', brand);
    return { message: 'Verification code sent to your phone.' };
  }

  /** Verify the OTP and issue a short-lived token for setting a new PIN. */
  async verifyPinReset(
    userId: string,
    dto: VerifyPinResetDto,
  ): Promise<{ pinResetToken: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true, isSuspended: true },
    });
    if (!user) throw new BadRequestException('Account not found');
    if (user.isSuspended) {
      throw new ForbiddenException('Your account has been suspended. Please contact support.');
    }

    await this.otp.verify(user.phone, dto.code, 'reset_pin');

    const pinResetToken = this.jwt.sign(
      { sub: userId, phone: user.phone, purpose: 'pin_reset', jti: randomUUID() },
      { secret: this.pinResetSecret(), expiresIn: '10m' },
    );
    return { pinResetToken };
  }

  /** Set a new PIN using the token from verifyPinReset. */
  async resetPin(userId: string, dto: ResetPinDto): Promise<{ message: string }> {
    let payload: { sub?: string; phone?: string; purpose?: string };
    try {
      payload = this.jwt.verify(dto.pinResetToken, { secret: this.pinResetSecret() });
    } catch {
      throw new BadRequestException('Reset session is invalid or expired. Please request a new code.');
    }
    if (payload.purpose !== 'pin_reset' || payload.sub !== userId) {
      throw new BadRequestException('Reset session is invalid or expired. Please request a new code.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, isSuspended: true },
    });
    if (!user) throw new BadRequestException('Account not found');
    if (user.isSuspended) {
      throw new ForbiddenException('Your account has been suspended. Please contact support.');
    }

    const pinHash = await argon2.hash(dto.pin);
    await this.prisma.user.update({ where: { id: userId }, data: { pinHash } });
    return { message: 'PIN updated successfully.' };
  }

  async refreshTokens(dto: RefreshTokenDto): Promise<IssuedTokens> {
    const result = await this.tokens.rotateRefreshToken(dto.refreshToken, dto.deviceId);
    const { userId: _userId, ...tokens } = result;
    return tokens;
  }

  async logout(userId: string, deviceId: string): Promise<void> {
    await this.tokens.revokeDevice(userId, deviceId);
  }

  async setPin(userId: string, dto: SetPinDto): Promise<void> {
    const pinHash = await argon2.hash(dto.pin);
    await this.prisma.user.update({
      where: { id: userId },
      data: { pinHash },
    });
  }

  async changePin(userId: string, dto: ChangePinDto): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { pinHash: true },
    });

    if (!user?.pinHash) {
      throw new BadRequestException('No PIN set. Use POST /auth/pin to set one first.');
    }

    const currentPinValid = await argon2.verify(user.pinHash, dto.currentPin);
    if (!currentPinValid) {
      throw new UnauthorizedException('Current PIN is incorrect');
    }

    const newPinHash = await argon2.hash(dto.newPin);
    await this.prisma.user.update({
      where: { id: userId },
      data: { pinHash: newPinHash },
    });
  }

  async verifyPin(userId: string, dto: VerifyPinDto, ipAddress?: string): Promise<{ actionToken: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { pinHash: true },
    });

    if (!user?.pinHash) {
      throw new BadRequestException('No PIN set. Please set your PIN first.');
    }

    // Check lockout: count recent failures (last 24h)
    const recentFailures = await this.prisma.pinAttempt.count({
      where: {
        userId,
        success: false,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });

    if (recentFailures >= PIN_MAX_ATTEMPTS) {
      const latestFailure = await this.prisma.pinAttempt.findFirst({
        where: { userId, success: false },
        orderBy: { createdAt: 'desc' },
      });
      const lockoutEnd = latestFailure
        ? new Date(latestFailure.createdAt.getTime() + PIN_LOCKOUT_MINUTES * 60 * 1000)
        : new Date();

      if (new Date() < lockoutEnd) {
        throw new ForbiddenException(
          `PIN locked due to too many failed attempts. Try again after ${lockoutEnd.toISOString()}`,
        );
      }
    }

    const pinValid = await argon2.verify(user.pinHash, dto.pin);

    // Record attempt (never log the pin itself)
    await this.prisma.pinAttempt.create({
      data: { userId, success: pinValid, ipAddress },
    });

    if (!pinValid) {
      const remaining = PIN_MAX_ATTEMPTS - recentFailures - 1;
      throw new UnauthorizedException(
        `Incorrect PIN. ${remaining > 0 ? `${remaining} attempts remaining.` : 'Account locked.'}`,
      );
    }

    // Issue short-lived single-use action token (5 minutes)
    const actionToken = this.jwt.sign(
      { sub: userId, purpose: 'action', jti: randomUUID() },
      { expiresIn: '5m' },
    );

    return { actionToken };
  }

  private toUserProfile(user: {
    id: string;
    phone: string;
    email: string | null;
    firstName?: string | null;
    lastName?: string | null;
    kycTier: string;
    isActive: boolean;
    createdAt: Date;
    pinHash?: string | null;
    roleAssignments?: Array<{ role: { name: string } }>;
  }): UserProfile {
    return {
      id: user.id,
      phone: user.phone,
      email: user.email,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
      kycTier: user.kycTier as UserProfile['kycTier'],
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
      roles: (user.roleAssignments ?? []).map((ra) => ra.role.name),
      hasPin: Boolean(user.pinHash),
    };
  }
}
