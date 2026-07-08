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
exports.IdempotencyInterceptor = exports.RequireIdempotency = exports.IDEMPOTENCY_REQUIRED_KEY = void 0;
const common_1 = require("@nestjs/common");
const rxjs_1 = require("rxjs");
const operators_1 = require("rxjs/operators");
exports.IDEMPOTENCY_REQUIRED_KEY = 'idempotencyRequired';
const RequireIdempotency = () => 
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(target, key, descriptor) => {
    Reflect.defineMetadata(exports.IDEMPOTENCY_REQUIRED_KEY, true, descriptor.value);
    return descriptor;
};
exports.RequireIdempotency = RequireIdempotency;
// In-memory cache for dev; swap to Redis in production
const cache = new Map();
/**
 * IdempotencyInterceptor
 *
 * For routes decorated with @RequireIdempotency():
 * - Rejects requests with no Idempotency-Key header (400)
 * - Returns cached response if key was seen before (no re-execution)
 * - Caches successful responses for 24 hours
 */
let IdempotencyInterceptor = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var IdempotencyInterceptor = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            IdempotencyInterceptor = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        reflector;
        constructor(reflector) {
            this.reflector = reflector;
        }
        intercept(context, next) {
            const required = this.reflector.get(exports.IDEMPOTENCY_REQUIRED_KEY, context.getHandler());
            if (!required)
                return next.handle();
            const request = context.switchToHttp().getRequest();
            const key = request.headers['idempotency-key'];
            if (!key) {
                throw new common_1.BadRequestException('Idempotency-Key header is required for this operation');
            }
            const cached = cache.get(key);
            if (cached !== undefined) {
                const response = context.switchToHttp().getResponse();
                response.setHeader('X-Idempotency-Replay', 'true');
                return (0, rxjs_1.of)(cached);
            }
            return next.handle().pipe((0, operators_1.tap)((data) => {
                cache.set(key, data);
                // Auto-expire after 24 hours
                setTimeout(() => cache.delete(key), 24 * 60 * 60 * 1000);
            }));
        }
    };
    return IdempotencyInterceptor = _classThis;
})();
exports.IdempotencyInterceptor = IdempotencyInterceptor;
//# sourceMappingURL=idempotency.interceptor.js.map