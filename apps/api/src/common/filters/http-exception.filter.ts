import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

interface ErrorResponse {
  data: null;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/**
 * HttpExceptionFilter
 *
 * Catches all HTTP exceptions and formats them as:
 * { data: null, error: { code, message, details? } }
 *
 * Never leaks stack traces to the client.
 */
@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message = 'An unexpected error occurred';
    let details: unknown;

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const resp = exceptionResponse as { message?: string | string[]; error?: string };
      if (Array.isArray(resp.message)) {
        message = resp.message[0] ?? message;
        details = resp.message;
      } else if (typeof resp.message === 'string') {
        message = resp.message;
      }
    }

    // Log 5xx errors with full details (never log sensitive data like passwords/tokens)
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(`HTTP ${status}: ${message}`, exception.stack);
    }

    const errorBody: ErrorResponse = {
      data: null,
      error: {
        code: this.getErrorCode(status),
        message,
        ...(details !== undefined && { details }),
      },
    };

    response.status(status).json(errorBody);
  }

  private getErrorCode(status: number): string {
    const codes: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      422: 'UNPROCESSABLE_ENTITY',
      429: 'TOO_MANY_REQUESTS',
      500: 'INTERNAL_SERVER_ERROR',
      502: 'BAD_GATEWAY',
      503: 'SERVICE_UNAVAILABLE',
    };
    return codes[status] ?? 'ERROR';
  }
}
