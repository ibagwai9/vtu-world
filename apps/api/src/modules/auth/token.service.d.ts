import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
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
export declare class TokenService {
    private readonly jwt;
    private readonly prisma;
    private readonly logger;
    constructor(jwt: JwtService, prisma: PrismaService);
    issueTokens(user: {
        id: string;
        phone: string;
    }, deviceId: string, deviceName?: string, ipAddress?: string): Promise<IssuedTokens>;
    rotateRefreshToken(rawToken: string, deviceId: string): Promise<IssuedTokens & {
        userId: string;
    }>;
    revokeDevice(userId: string, deviceId: string): Promise<void>;
    revokeFamily(userId: string): Promise<void>;
    private hashToken;
}
//# sourceMappingURL=token.service.d.ts.map