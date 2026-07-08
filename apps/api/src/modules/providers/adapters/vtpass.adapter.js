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
exports.VtpassAdapter = void 0;
const common_1 = require("@nestjs/common");
const axios_1 = __importDefault(require("axios"));
/**
 * VtpassAdapter
 *
 * Concrete implementation of ProviderAdapter for VTpass API.
 * Maps VTpass-specific responses to the normalized interface.
 *
 * Docs: https://vtpass.com/documentation/
 */
let VtpassAdapter = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var VtpassAdapter = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            VtpassAdapter = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        config;
        name = 'vtpass';
        client;
        logger = new common_1.Logger(VtpassAdapter.name);
        constructor(config) {
            this.config = config;
            this.client = axios_1.default.create({
                baseURL: config.get('VTPASS_BASE_URL', 'https://sandbox.vtpass.com/api'),
                headers: {
                    'api-key': config.get('VTPASS_API_KEY', ''),
                    'secret-key': config.get('VTPASS_SECRET_KEY', ''),
                    'Content-Type': 'application/json',
                },
                timeout: 30_000,
            });
        }
        async validateRecipient(_service, identifier, network) {
            try {
                const response = await this.client.post('/merchant-verify', {
                    billersCode: identifier,
                    serviceID: network,
                    type: 'prepaid',
                });
                const content = response.data.content;
                return {
                    valid: response.data.code === '000',
                    meta: {
                        name: content?.Customer_Name,
                        address: content?.Address,
                    },
                };
            }
            catch (error) {
                this.logger.error('VTpass validateRecipient error', error);
                return { valid: false };
            }
        }
        async getPlans(service, network) {
            try {
                const serviceId = this.mapServiceId(service, network);
                const response = await this.client.get(`/service-variations?serviceID=${serviceId}`);
                return (response.data.content?.varations ?? []).map((v) => ({
                    id: v.variation_code,
                    name: v.name,
                    externalId: v.variation_code,
                    priceKobo: Math.round(parseFloat(v.variation_amount) * 100),
                }));
            }
            catch (error) {
                this.logger.error('VTpass getPlans error', error);
                return [];
            }
        }
        async purchase(payload, idempotencyKey) {
            try {
                const response = await this.client.post('/pay', {
                    request_id: idempotencyKey,
                    serviceID: this.mapServiceId(payload.serviceType, payload.network),
                    billersCode: payload.recipient,
                    variation_code: payload.planId,
                    amount: payload.amountKobo / 100, // VTpass uses Naira
                    phone: payload.recipient,
                });
                const isSuccess = response.data.code === '000';
                const transactionId = response.data.content?.transactions?.transactionId ?? idempotencyKey;
                return {
                    providerReference: transactionId,
                    status: isSuccess ? 'success' : 'failed',
                    message: response.data.response_description,
                    rawResponse: response.data,
                };
            }
            catch (error) {
                this.logger.error('VTpass purchase error', error);
                return {
                    providerReference: idempotencyKey,
                    status: 'failed',
                    message: 'Provider request failed',
                };
            }
        }
        async handleWebhook(rawPayload, _signature) {
            // VTpass sends async callbacks — normalize here
            const payload = rawPayload;
            return {
                providerReference: payload.transactionId ?? payload.requestId ?? '',
                status: payload.code === '000' ? 'success' : 'failed',
                message: payload.response_description,
            };
        }
        mapServiceId(service, network) {
            const map = {
                'airtime:mtn': 'mtn',
                'airtime:glo': 'glo',
                'airtime:airtel': 'airtel',
                'airtime:9mobile': '9mobile',
                'data:mtn': 'mtn-data',
                'data:glo': 'glo-data',
                'data:airtel': 'airtel-data',
                'data:9mobile': 'etisalat-data',
                'cable:dstv': 'dstv',
                'cable:gotv': 'gotv',
                'cable:startimes': 'startimes',
                'electricity:ekedc': 'ekedc',
                'electricity:ikedc': 'ikeja-electric',
                'electricity:aedc': 'abuja-electric',
                'education:waec': 'waec',
                'education:neco': 'neco',
                'education:jamb': 'jamb',
            };
            const key = network ? `${service}:${network}` : service;
            return map[key] ?? service;
        }
    };
    return VtpassAdapter = _classThis;
})();
exports.VtpassAdapter = VtpassAdapter;
//# sourceMappingURL=vtpass.adapter.js.map