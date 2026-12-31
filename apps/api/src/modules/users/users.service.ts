import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { OtpService } from '../auth/otp.service';
import { ZENVTU_BRAND } from '../../common/brand';
import type { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
  ) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { roleAssignments: { include: { role: true } } },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async findByPhone(phone: string) {
    return this.prisma.user.findUnique({ where: { phone } });
  }

  async getProfile(userId: string) {
    const user = await this.findById(userId);
    return this.toProfile(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const current = await this.findById(userId);

    const data: {
      firstName?: string | null;
      lastName?: string | null;
      pendingEmail?: string | null;
    } = {};

    if (dto.firstName !== undefined) data.firstName = dto.firstName.trim() || null;
    if (dto.lastName !== undefined) data.lastName = dto.lastName.trim() || null;

    // A new email is only pending until the user confirms the code sent to it.
    // The old email stays active until then.
    let pendingEmailToSend: string | null = null;
    if (dto.email !== undefined) {
      const normalized = dto.email.trim().toLowerCase();
      const currentEmail = current.email?.toLowerCase() ?? null;
      if (normalized !== currentEmail) {
        const existing = await this.prisma.user.findFirst({
          where: {
            email: { equals: normalized, mode: 'insensitive' },
            NOT: { id: userId },
          },
          select: { id: true },
        });
        if (existing) {
          throw new ConflictException('That email address is already in use');
        }
        pendingEmailToSend = normalized;
      }
    }

    if (pendingEmailToSend) {
      // Send the code first. If delivery fails, nothing changes.
      await this.otp.generateAndSendEmail(pendingEmailToSend, 'change_email', ZENVTU_BRAND);
      data.pendingEmail = pendingEmailToSend;
    }

    if (Object.keys(data).length === 0) {
      return this.toProfile(current);
    }

    let updated;
    try {
      updated = await this.prisma.user.update({
        where: { id: userId },
        data,
        include: { roleAssignments: { include: { role: true } } },
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('That email address is already in use');
      }
      throw err;
    }
    return this.toProfile(updated);
  }

  /** Confirm a pending email change with the code sent to the new address. */
  async confirmEmailChange(userId: string, code: string) {
    const user = await this.findById(userId);
    if (!user.pendingEmail) {
      throw new BadRequestException('No pending email change. Save a new email first.');
    }

    const normalized = user.pendingEmail.trim().toLowerCase();
    await this.otp.verify(normalized, code, 'change_email');

    const existing = await this.prisma.user.findFirst({
      where: {
        email: { equals: normalized, mode: 'insensitive' },
        NOT: { id: userId },
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('That email address is already in use');
    }

    try {
      const updated = await this.prisma.user.update({
        where: { id: userId },
        data: { email: normalized, pendingEmail: null },
        include: { roleAssignments: { include: { role: true } } },
      });
      return this.toProfile(updated);
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('That email address is already in use');
      }
      throw err;
    }
  }

  private toProfile(user: {
    id: string;
    phone: string;
    email: string | null;
    pendingEmail?: string | null;
    firstName: string | null;
    lastName: string | null;
    kycTier: string;
    isActive: boolean;
    createdAt: Date;
    pinHash?: string | null;
    roleAssignments: Array<{ role: { name: string } }>;
  }) {
    return {
      id: user.id,
      phone: user.phone,
      email: user.email,
      pendingEmail: user.pendingEmail ?? null,
      firstName: user.firstName,
      lastName: user.lastName,
      kycTier: user.kycTier,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
      roles: user.roleAssignments.map((ra) => ra.role.name),
      hasPin: Boolean(user.pinHash),
    };
  }
}
