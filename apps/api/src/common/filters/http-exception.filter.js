"use strict";
var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HttpExceptionFilter = void 0;
const common_1 = require("@nestjs/common");
/**
 * HttpExceptionFilter
 *
 * Catches all HTTP exceptions and formats them as:
 * { data: null, error: { code, message, details? } }
 *
 * Never leaks stack traces to the client.
 */
let HttpExceptionFilter = (() => {
    let _classDecorators = [(0, common_1.Catch)(common_1.HttpException)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var HttpExceptionFilter = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            HttpExceptionFilter = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        logger = new common_1.Logger(HttpExceptionFilter.name);
        catch(exception, host) {
            const ctx = host.switchToHttp();
            const response = ctx.getResponse();
            const status = exception.getStatus();
            const exceptionResponse = exception.getResponse();
            let message = 'An unexpected error occurred';
            let details;
            if (typeof exceptionResponse === 'string') {
                message = exceptionResponse;
            }
            else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
                const resp = exceptionResponse;
                if (Array.isArray(resp.message)) {
                    message = resp.message[0] ?? message;
                    details = resp.message;
                }
                else if (typeof resp.message === 'string') {
                    message = resp.message;
                }
            }
            // Log 5xx errors with full details (never log sensitive data like passwords/tokens)
            if (status >= common_1.HttpStatus.INTERNAL_SERVER_ERROR) {
                this.logger.error(`HTTP ${status}: ${message}`, exception.stack);
            }
            const errorBody = {
                data: null,
                error: {
                    code: this.getErrorCode(status),
                    message,
                    ...(details !== undefined && { details }),
                },
            };
            response.status(status).json(errorBody);
        }
        getErrorCode(status) {
            const codes = {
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
    };
    return HttpExceptionFilter = _classThis;
})();
exports.HttpExceptionFilter = HttpExceptionFilter;
//# sourceMappingURL=http-exception.filter.js.map