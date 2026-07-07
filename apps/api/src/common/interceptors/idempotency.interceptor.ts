import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  BadRequestException,
} from '@nestjs/common';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

export const IDEMPOTENCY_REQUIRED_KEY = 'idempotencyRequired';
export const RequireIdempotency = () =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (target: any, key: string, descriptor: PropertyDescriptor) => {
    Reflect.defineMetadata(IDEMPOTENCY_REQUIRED_KEY, true, descriptor.value as object);
    return descriptor;
  };

// In-memory cache for dev; swap to Redis in production
const cache = new Map<string, unknown>();

/**
 * IdempotencyInterceptor
 *
 * For routes decorated with @RequireIdempotency():
 * - Rejects requests with no Idempotency-Key header (400)
 * - Returns cached response if key was seen before (no re-execution)
 * - Caches successful responses for 24 hours
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const required = this.reflector.get<boolean | undefined>(
      IDEMPOTENCY_REQUIRED_KEY,
      context.getHandler(),
    );

    if (!required) return next.handle();

    const request = context.switchToHttp().getRequest<Request>();
    const key = request.headers['idempotency-key'] as string | undefined;

    if (!key) {
      throw new BadRequestException('Idempotency-Key header is required for this operation');
    }

    const cached = cache.get(key);
    if (cached !== undefined) {
      const response = context.switchToHttp().getResponse<Response>();
      response.setHeader('X-Idempotency-Replay', 'true');
      return of(cached);
    }

    return next.handle().pipe(
      tap((data: unknown) => {
        cache.set(key, data);
        // Auto-expire after 24 hours
        setTimeout(() => cache.delete(key), 24 * 60 * 60 * 1000);
      }),
    );
  }
}
