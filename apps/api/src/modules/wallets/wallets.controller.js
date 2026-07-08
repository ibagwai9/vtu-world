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
exports.WalletsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const public_decorator_1 = require("../../common/decorators/public.decorator");
const class_validator_1 = require("class-validator");
let FundWalletDto = (() => {
    let _amountKobo_decorators;
    let _amountKobo_initializers = [];
    let _amountKobo_extraInitializers = [];
    return class FundWalletDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _amountKobo_decorators = [(0, class_validator_1.IsInt)(), (0, class_validator_1.Min)(50000, { message: 'Minimum funding amount is ₦500' }), (0, class_validator_1.Max)(50000000, { message: 'Maximum single funding is ₦500,000' })];
            __esDecorate(null, null, _amountKobo_decorators, { kind: "field", name: "amountKobo", static: false, private: false, access: { has: obj => "amountKobo" in obj, get: obj => obj.amountKobo, set: (obj, value) => { obj.amountKobo = value; } }, metadata: _metadata }, _amountKobo_initializers, _amountKobo_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        amountKobo = __runInitializers(this, _amountKobo_initializers, void 0);
        constructor() {
            __runInitializers(this, _amountKobo_extraInitializers);
        }
    };
})();
let WalletsController = (() => {
    let _classDecorators = [(0, swagger_1.ApiTags)('wallet'), (0, swagger_1.ApiBearerAuth)(), (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard), (0, common_1.Controller)('wallet')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _getBalance_decorators;
    let _initiateFunding_decorators;
    let _handleWebhook_decorators;
    let _getLedger_decorators;
    var WalletsController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _getBalance_decorators = [(0, common_1.Get)()];
            _initiateFunding_decorators = [(0, common_1.Post)('fund/initiate'), (0, common_1.HttpCode)(common_1.HttpStatus.OK)];
            _handleWebhook_decorators = [(0, public_decorator_1.Public)(), (0, common_1.Post)('fund/webhook'), (0, common_1.HttpCode)(common_1.HttpStatus.OK)];
            _getLedger_decorators = [(0, common_1.Get)('ledger')];
            __esDecorate(this, null, _getBalance_decorators, { kind: "method", name: "getBalance", static: false, private: false, access: { has: obj => "getBalance" in obj, get: obj => obj.getBalance }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _initiateFunding_decorators, { kind: "method", name: "initiateFunding", static: false, private: false, access: { has: obj => "initiateFunding" in obj, get: obj => obj.initiateFunding }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _handleWebhook_decorators, { kind: "method", name: "handleWebhook", static: false, private: false, access: { has: obj => "handleWebhook" in obj, get: obj => obj.handleWebhook }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _getLedger_decorators, { kind: "method", name: "getLedger", static: false, private: false, access: { has: obj => "getLedger" in obj, get: obj => obj.getLedger }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            WalletsController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        wallets = __runInitializers(this, _instanceExtraInitializers);
        ledger;
        constructor(wallets, ledger) {
            this.wallets = wallets;
            this.ledger = ledger;
        }
        getBalance(user) {
            return this.wallets.getBalance(user.sub);
        }
        initiateFunding(user, dto) {
            return this.wallets.initiateFunding(user.sub, dto.amountKobo);
        }
        async handleWebhook(req, signature) {
            const rawBody = req.rawBody;
            if (!rawBody)
                return { received: true };
            await this.wallets.processWebhook(rawBody, signature);
            return { received: true };
        }
        getLedger(user, cursor, limit = 20) {
            return this.ledger.getEntries(user.sub, cursor, Number(limit));
        }
    };
    return WalletsController = _classThis;
})();
exports.WalletsController = WalletsController;
//# sourceMappingURL=wallets.controller.js.map