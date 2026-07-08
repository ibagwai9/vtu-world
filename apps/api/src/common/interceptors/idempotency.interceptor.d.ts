import { NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { Reflector } from '@nestjs/core';
export declare const IDEMPOTENCY_REQUIRED_KEY = "idempotencyRequired";
export declare const RequireIdempotency: () => (target: any, key: string, descriptor: PropertyDescriptor) => PropertyDescriptor;
/**
 * IdempotencyInterceptor
 *
 * For routes decorated with @RequireIdempotency():
 * - Rejects requests with no Idempotency-Key header (400)
 * - Returns cached response if key was seen before (no re-execution)
 * - Caches successful responses for 24 hours
 */
export declare class IdempotencyInterceptor implements NestInterceptor {
    private readonly reflector;
    constructor(reflector: Reflector);
    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown>;
}
//# sourceMappingURL=idempotency.interceptor.d.ts.map