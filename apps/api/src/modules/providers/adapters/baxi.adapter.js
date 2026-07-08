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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaxiAdapter = void 0;
const common_1 = require("@nestjs/common");
const axios_1 = __importDefault(require("axios"));
/**
 * BaxiAdapter
 *
 * Concrete implementation of ProviderAdapter for Baxi (BaxiBox) API.
 * Docs: https://baxi.co
 */
let BaxiAdapter = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var BaxiAdapter = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            BaxiAdapter = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        config;
        name = 'baxi';
        client;
        logger = new common_1.Logger(BaxiAdapter.name);
        constructor(config) {
            this.config = config;
            this.client = axios_1.default.create({
                baseURL: config.get('BAXI_BASE_URL', 'https://payments.baxibox.com/api/identity/sandbox'),
                headers: {
                    'x-api-key': config.get('BAXI_API_KEY', ''),
                    'Content-Type': 'application/json',
                },
                timeout: 30_000,
            });
        }
        async validateRecipient(_service, identifier, _network) {
            try {
                const response = await this.client.post('/verify', { smartcard_number: identifier });
                return {
                    valid: response.data.code === 200,
                    meta: {
                        name: response.data.data?.customerName,
                        address: response.data.data?.address,
                    },
                };
            }
            catch (error) {
                this.logger.error('Baxi validateRecipient error', error);
                return { valid: false };
            }
        }
        async getPlans(service, network) {
            try {
                const response = await this.client.get(`/services/${service}/${network ?? ''}/products`);
                return (response.data.data ?? []).map((p) => ({
                    id: String(p.id),
                    name: p.name,
                    externalId: p.code ?? String(p.id),
                    priceKobo: p.price * 100,
                }));
            }
            catch (error) {
                this.logger.error('Baxi getPlans error', error);
                return [];
            }
        }
        async purchase(payload, idempotencyKey) {
            try {
                const response = await this.client.post('/topup', {
                    agentId: this.config.get('BAXI_AGENT_ID'),
                    agentReference: idempotencyKey,
                    service_type: payload.serviceType,
                    amount: payload.amountKobo / 100,
                    phone: payload.recipient,
                    plan: payload.planId,
                });
                const isSuccess = response.data.code === 200;
                return {
                    providerReference: response.data.data?.transactionReference ?? idempotencyKey,
                    status: isSuccess ? 'success' : 'failed',
                    message: response.data.message,
                    rawResponse: response.data,
                };
            }
            catch (error) {
                this.logger.error('Baxi purchase error', error);
                return {
                    providerReference: idempotencyKey,
                    status: 'failed',
                    message: 'Provider request failed',
                };
            }
        }
        async handleWebhook(rawPayload, _signature) {
            const payload = rawPayload;
            return {
                providerReference: payload.transactionRef ?? payload.agentReference ?? '',
                status: payload.status === 'successful' ? 'success' : 'failed',
                message: payload.message,
            };
        }
    };
    return BaxiAdapter = _classThis;
})();
exports.BaxiAdapter = BaxiAdapter;
//# sourceMappingURL=baxi.adapter.js.map