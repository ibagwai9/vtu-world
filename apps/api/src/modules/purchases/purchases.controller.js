"use strict";
var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.PurchasesController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const idempotency_interceptor_1 = require("../../common/interceptors/idempotency.interceptor");
let PurchasesController = (() => {
    let _classDecorators = [(0, swagger_1.ApiTags)('purchases'), (0, swagger_1.ApiBearerAuth)(), (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard), (0, common_1.Controller)('purchases')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _validateRecipient_decorators;
    let _purchase_decorators;
    let _getPurchase_decorators;
    var PurchasesController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _validateRecipient_decorators = [(0, common_1.Post)('validate-recipient'), (0, common_1.HttpCode)(common_1.HttpStatus.OK)];
            _purchase_decorators = [(0, common_1.Post)(), (0, common_1.HttpCode)(common_1.HttpStatus.ACCEPTED), (0, common_1.UseInterceptors)(idempotency_interceptor_1.IdempotencyInterceptor), (0, swagger_1.ApiHeader)({ name: 'Idempotency-Key', required: true, description: 'UUID for request deduplication' })];
            _getPurchase_decorators = [(0, common_1.Get)(':id')];
            __esDecorate(this, null, _validateRecipient_decorators, { kind: "method", name: "validateRecipient", static: false, private: false, access: { has: obj => "validateRecipient" in obj, get: obj => obj.validateRecipient }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _purchase_decorators, { kind: "method", name: "purchase", static: false, private: false, access: { has: obj => "purchase" in obj, get: obj => obj.purchase }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _getPurchase_decorators, { kind: "method", name: "getPurchase", static: false, private: false, access: { has: obj => "getPurchase" in obj, get: obj => obj.getPurchase }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            PurchasesController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        purchases = __runInitializers(this, _instanceExtraInitializers);
        constructor(purchases) {
            this.purchases = purchases;
        }
        validateRecipient(dto) {
            return this.purchases.validateRecipient(dto);
        }
        purchase(user, dto, idempotencyKey) {
            return this.purchases.purchase(user.sub, dto, idempotencyKey);
        }
        getPurchase(user, id) {
            return this.purchases.getPurchase(user.sub, id);
        }
    };
    return PurchasesController = _classThis;
})();
exports.PurchasesController = PurchasesController;
//# sourceMappingURL=purchases.controller.js.map