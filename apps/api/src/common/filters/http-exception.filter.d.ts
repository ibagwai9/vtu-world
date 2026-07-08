import { ExceptionFilter, ArgumentsHost, HttpException } from '@nestjs/common';
/**
 * HttpExceptionFilter
 *
 * Catches all HTTP exceptions and formats them as:
 * { data: null, error: { code, message, details? } }
 *
 * Never leaks stack traces to the client.
 */
export declare class HttpExceptionFilter implements ExceptionFilter {
    private readonly logger;
    catch(exception: HttpException, host: ArgumentsHost): void;
    private getErrorCode;
}
//# sourceMappingURL=http-exception.filter.d.ts.map