import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';

interface JwtPayload {
  sub: string;
  phone: string;
  roles: string[];
  iat: number;
  exp: number;
}

export interface RequestUser {
  sub: string;
  phone: string;
  roles: string[];
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET', 'CHANGE_THIS_IN_PRODUCTION'),
    });
  }

  async validate(payload: JwtPayload): Promise<RequestUser> {
    // Verify user still exists and is active
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, phone: true, isActive: true, isSuspended: true },
    });

    if (!user || !user.isActive || user.isSuspended) {
      throw new UnauthorizedException('Account is inactive or suspended');
    }

    // Return what gets attached to req.user
    return {
      sub: payload.sub,
      phone: payload.phone,
      roles: payload.roles,
    };
  }
}
