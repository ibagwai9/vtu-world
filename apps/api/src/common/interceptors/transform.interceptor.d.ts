import { NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
export interface ApiResponse<T> {
    data: T | null;
    error: null;
    meta?: {
        page?: number;
        pageSize?: number;
        total?: number;
        nextCursor?: string;
    };
}
/**
 * TransformInterceptor
 *
 * Wraps all successful responses in the standard envelope:
 * { data: T, error: null, meta?: {...} }
 *
 * Errors are handled by the HttpExceptionFilter instead.
 */
export declare class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
    intercept(_context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T>>;
}
//# sourceMappingURL=transform.interceptor.d.ts.map