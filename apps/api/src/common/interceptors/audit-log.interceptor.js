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
exports.AuditLogInterceptor = exports.AuditAction = exports.AUDIT_ACTION_KEY = void 0;
const common_1 = require("@nestjs/common");
const operators_1 = require("rxjs/operators");
exports.AUDIT_ACTION_KEY = 'auditAction';
const AuditAction = (action) => 
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(target, key, descriptor) => {
    Reflect.defineMetadata(exports.AUDIT_ACTION_KEY, action, descriptor.value);
    return descriptor;
};
exports.AuditAction = AuditAction;
/**
 * AuditLogInterceptor
 *
 * Writes an audit_logs entry for every admin mutation that
 * uses the @AuditAction('action.description') decorator.
 *
 * Only fires on successful (non-error) responses.
 */
let AuditLogInterceptor = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var AuditLogInterceptor = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AuditLogInterceptor = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        reflector;
        logger = new common_1.Logger(AuditLogInterceptor.name);
        constructor(prisma, reflector) {
            this.prisma = prisma;
            this.reflector = reflector;
        }
        intercept(context, next) {
            const action = this.reflector.get(exports.AUDIT_ACTION_KEY, context.getHandler());
            // Only audit routes decorated with @AuditAction
            if (!action)
                return next.handle();
            const request = context.switchToHttp().getRequest();
            const userId = request.user?.sub;
            return next.handle().pipe((0, operators_1.tap)({
                next: (responseData) => {
                    if (!userId)
                        return;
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
                            },
                        },
                    })
                        .catch((err) => {
                        this.logger.error('Failed to write audit log', err);
                    });
                },
            }));
        }
    };
    return AuditLogInterceptor = _classThis;
})();
exports.AuditLogInterceptor = AuditLogInterceptor;
//# sourceMappingURL=audit-log.interceptor.js.map