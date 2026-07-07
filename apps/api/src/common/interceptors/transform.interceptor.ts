import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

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
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(_context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((data) => ({
        data: data ?? null,
        error: null,
      })),
    );
  }
}
