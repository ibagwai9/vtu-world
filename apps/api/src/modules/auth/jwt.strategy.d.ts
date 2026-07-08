import { Strategy } from 'passport-jwt';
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
declare const JwtStrategy_base: new (...args: any[]) => Strategy;
export declare class JwtStrategy extends JwtStrategy_base {
    private readonly prisma;
    constructor(config: ConfigService, prisma: PrismaService);
    validate(payload: JwtPayload): Promise<RequestUser>;
}
export {};
//# sourceMappingURL=jwt.strategy.d.ts.map