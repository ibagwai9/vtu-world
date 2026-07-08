import { PrismaService } from '../../prisma/prisma.service';
export declare class OtpService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    generateAndSend(phone: string, purpose: 'register' | 'login' | 'reset_password'): Promise<void>;
    verify(phone: string, code: string, purpose: 'register' | 'login' | 'reset_password'): Promise<void>;
    private hashCode;
    private sendSms;
}
//# sourceMappingURL=otp.service.d.ts.map