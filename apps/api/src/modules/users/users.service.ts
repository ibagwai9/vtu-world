import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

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
    return {
      id: user.id,
      phone: user.phone,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      kycTier: user.kycTier,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
      roles: user.roleAssignments.map((ra) => ra.role.name),
      hasPin: Boolean(user.pinHash),
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    let updated;
    try {
      updated = await this.prisma.user.update({
        where: { id: userId },
        data: {
          ...(dto.email !== undefined && { email: dto.email }),
          ...(dto.firstName !== undefined && { firstName: dto.firstName.trim() || null }),
          ...(dto.lastName !== undefined && { lastName: dto.lastName.trim() || null }),
        },
        include: { roleAssignments: { include: { role: true } } },
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('That email address is already in use');
      }
      throw err;
    }
    return {
      id: updated.id,
      phone: updated.phone,
      email: updated.email,
      firstName: updated.firstName,
      lastName: updated.lastName,
      kycTier: updated.kycTier,
      isActive: updated.isActive,
      createdAt: updated.createdAt.toISOString(),
      roles: updated.roleAssignments.map((ra) => ra.role.name),
      hasPin: Boolean(updated.pinHash),
    };
  }
}
