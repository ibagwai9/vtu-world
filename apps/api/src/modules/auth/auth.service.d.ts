import { PrismaService } from '../../prisma/prisma.service';
import { OtpService } from './otp.service';
import { TokenService, IssuedTokens } from './token.service';
import { JwtService } from '@nestjs/jwt';
import type { RegisterDto } from './dto/register.dto';
import type { LoginDto, RefreshTokenDto } from './dto/login.dto';
import type { SetPinDto, ChangePinDto, VerifyPinDto } from './dto/pin.dto';
import type { UserProfile } from '@vtu/shared-types';
export declare class AuthService {
    private readonly prisma;
    private readonly otp;
    private readonly tokens;
    private readonly jwt;
    private readonly logger;
    constructor(prisma: PrismaService, otp: OtpService, tokens: TokenService, jwt: JwtService);
    register(dto: RegisterDto): Promise<{
        message: string;
    }>;
    login(dto: LoginDto, ipAddress?: string): Promise<IssuedTokens & {
        user: UserProfile;
    }>;
    refreshTokens(dto: RefreshTokenDto): Promise<IssuedTokens>;
    logout(userId: string, deviceId: string): Promise<void>;
    setPin(userId: string, dto: SetPinDto): Promise<void>;
    changePin(userId: string, dto: ChangePinDto): Promise<void>;
    verifyPin(userId: string, dto: VerifyPinDto, ipAddress?: string): Promise<{
        actionToken: string;
    }>;
    private toUserProfile;
}
//# sourceMappingURL=auth.service.d.ts.map