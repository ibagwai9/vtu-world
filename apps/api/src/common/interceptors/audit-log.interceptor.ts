import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';

export const AUDIT_ACTION_KEY = 'auditAction';
export const AuditAction = (action: string) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (target: any, key: string, descriptor: PropertyDescriptor) => {
    Reflect.defineMetadata(AUDIT_ACTION_KEY, action, descriptor.value as object);
    return descriptor;
  };

interface AuthRequest {
  user?: { sub?: string };
  method: string;
  url: string;
  body?: unknown;
  ip: string;
}

/**
 * AuditLogInterceptor
 *
 * Writes an audit_logs entry for every admin mutation that
 * uses the @AuditAction('action.description') decorator.
 *
 * Only fires on successful (non-error) responses.
 */
@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditLogInterceptor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const action = this.reflector.get<string | undefined>(
      AUDIT_ACTION_KEY,
      context.getHandler(),
    );

    // Only audit routes decorated with @AuditAction
    if (!action) return next.handle();

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const userId = request.user?.sub;

    return next.handle().pipe(
      tap({
        next: (responseData: unknown) => {
          if (!userId) return;

          // Fire-and-forget — don't block the response
          this.prisma.auditLog
            .create({
              data: {
                userId,
                action,
                metadata: {
                  method: request.method,
                  url: request.url,
                  ip: request.ip,
                  body: request.body,
                  response: responseData,
                } as unknown as import('@prisma/client').Prisma.InputJsonValue,
              },
            })
            .catch((err: unknown) => {
              this.logger.error('Failed to write audit log', err);
            });
        },
      }),
    );
  }
}
