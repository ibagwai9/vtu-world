import { NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
export declare const AUDIT_ACTION_KEY = "auditAction";
export declare const AuditAction: (action: string) => (target: any, key: string, descriptor: PropertyDescriptor) => PropertyDescriptor;
/**
 * AuditLogInterceptor
 *
 * Writes an audit_logs entry for every admin mutation that
 * uses the @AuditAction('action.description') decorator.
 *
 * Only fires on successful (non-error) responses.
 */
export declare class AuditLogInterceptor implements NestInterceptor {
    private readonly prisma;
    private readonly reflector;
    private readonly logger;
    constructor(prisma: PrismaService, reflector: Reflector);
    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown>;
}
//# sourceMappingURL=audit-log.interceptor.d.ts.map