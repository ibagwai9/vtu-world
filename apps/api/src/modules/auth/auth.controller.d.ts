import { AuthService } from './auth.service';
import { OtpService } from './otp.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto, RefreshTokenDto } from './dto/login.dto';
import { OtpRequestDto, OtpVerifyDto } from './dto/otp.dto';
import { SetPinDto, ChangePinDto, VerifyPinDto } from './dto/pin.dto';
import type { Request } from 'express';
export declare class AuthController {
    private readonly auth;
    private readonly otp;
    constructor(auth: AuthService, otp: OtpService);
    register(dto: RegisterDto): Promise<{
        message: string;
    }>;
    login(dto: LoginDto, req: Request): Promise<import("./token.service").IssuedTokens & {
        user: import("@vtu/shared-types").UserProfile;
    }>;
    requestOtp(dto: OtpRequestDto): Promise<void>;
    verifyOtp(dto: OtpVerifyDto): Promise<void>;
    refreshTokens(dto: RefreshTokenDto): Promise<import("./token.service").IssuedTokens>;
    logout(user: {
        sub: string;
    }, deviceId: string): Promise<void>;
    setPin(user: {
        sub: string;
    }, dto: SetPinDto): Promise<void>;
    changePin(user: {
        sub: string;
    }, dto: ChangePinDto): Promise<void>;
    verifyPin(user: {
        sub: string;
    }, dto: VerifyPinDto, req: Request): Promise<{
        actionToken: string;
    }>;
}
//# sourceMappingURL=auth.controller.d.ts.map