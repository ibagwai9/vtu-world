export declare class OtpRequestDto {
    phone: string;
    purpose: 'register' | 'login' | 'reset_password';
}
export declare class OtpVerifyDto {
    phone: string;
    code: string;
    purpose: 'register' | 'login' | 'reset_password';
}
//# sourceMappingURL=otp.dto.d.ts.map