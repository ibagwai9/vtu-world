import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import * as crypto from 'crypto';
import { randomUUID } from 'crypto';

const REFRESH_EXPIRES_DAYS = 30;

export interface JwtPayload {
  sub: string;
  phone: string;
  roles: string[];
}

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async issueTokens(
    user: { id: string; phone: string },
    deviceId: string,
    deviceName?: string,
    ipAddress?: string,
  ): Promise<IssuedTokens> {
    // Fetch user roles for JWT payload
    const userWithRoles = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { roleAssignments: { include: { role: true } } },
    });

    const roles = (userWithRoles?.roleAssignments ?? []).map((ra) => ra.role.name);

    const payload: JwtPayload = { sub: user.id, phone: user.phone, roles };
    const accessToken = this.jwt.sign(payload);

    // Generate raw refresh token, store hashed
    const rawRefreshToken = randomUUID();
    const tokenHash = this.hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

    // Revoke existing refresh token for this device (one session per device)
    await this.prisma.refreshToken.updateMany({
      where: { userId: user.id, deviceId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        deviceId,
        deviceName,
        ipAddress,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: 15 * 60, // 15 minutes in seconds
    };
  }

  async rotateRefreshToken(
    rawToken: string,
    deviceId: string,
  ): Promise<IssuedTokens & { userId: string }> {
    const tokenHash = this.hashToken(rawToken);

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: if already revoked, revoke ALL sessions (security breach)
    if (stored.revokedAt !== null) {
      this.logger.warn(`Refresh token reuse detected for userId=${stored.userId}`);
      await this.revokeFamily(stored.userId);
      throw new UnauthorizedException('Session expired. Please log in again.');
    }

    if (new Date() > stored.expiresAt) {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token expired. Please log in again.');
    }

    // Revoke old token
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    // Issue new token pair
    const tokens = await this.issueTokens(
      { id: stored.userId, phone: stored.user.phone },
      deviceId,
    );

    return { ...tokens, userId: stored.userId };
  }

  async revokeDevice(userId: string, deviceId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, deviceId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeFamily(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
