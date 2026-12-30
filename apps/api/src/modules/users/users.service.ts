import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export class UpdateProfileDto {
  email?: string;
  firstName?: string;
  lastName?: string;
}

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
      kycTier: user.kycTier,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
      roles: user.roleAssignments.map((ra) => ra.role.name),
      hasPin: Boolean(user.pinHash),
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.email !== undefined && { email: dto.email }),
        // firstName/lastName would be added to schema when profile fields are extended
      },
    });
    return {
      id: updated.id,
      phone: updated.phone,
      email: updated.email,
      kycTier: updated.kycTier,
      isActive: updated.isActive,
      createdAt: updated.createdAt.toISOString(),
      hasPin: Boolean(updated.pinHash),
    };
  }
}
