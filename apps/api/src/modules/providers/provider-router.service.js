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
exports.ProviderRouterService = void 0;
const common_1 = require("@nestjs/common");
/**
 * ProviderRouterService
 *
 * Selects the active provider adapter for a given service type.
 * Reads `service_provider_config` from DB (admin-controlled), cached in Redis.
 * Falls back to secondary provider on timeout (configurable).
 *
 * No controller or purchase service should call a concrete adapter directly.
 */
let ProviderRouterService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var ProviderRouterService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            ProviderRouterService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        vtpass;
        baxi;
        logger = new common_1.Logger(ProviderRouterService.name);
        // Adapter registry — add new adapters here
        adapters;
        constructor(prisma, vtpass, baxi) {
            this.prisma = prisma;
            this.vtpass = vtpass;
            this.baxi = baxi;
            this.adapters = {
                vtpass: vtpass,
                baxi: baxi,
            };
        }
        /**
         * Returns the active adapter for a given service type + optional network.
         * Throws ServiceUnavailableException if no active provider is configured.
         */
        async getAdapter(service, network) {
            const config = await this.prisma.serviceProviderConfig.findFirst({
                where: {
                    serviceType: service,
                    ...(network ? { network } : {}),
                    isActive: true,
                },
                include: { activeProvider: true },
            });
            if (!config?.activeProvider) {
                this.logger.warn(`No active provider for service=${service} network=${network ?? 'any'}`);
                throw new common_1.ServiceUnavailableException(`Service temporarily unavailable: ${service}`);
            }
            const adapterKey = config.activeProvider.adapterKey;
            const adapter = this.adapters[adapterKey];
            if (!adapter) {
                this.logger.error(`Adapter '${adapterKey}' not registered`);
                throw new common_1.ServiceUnavailableException('Provider configuration error');
            }
            return adapter;
        }
        /**
         * Returns a specific provider adapter by its DB id.
         * Used for webhook routing.
         */
        async getAdapterById(providerId) {
            const provider = await this.prisma.provider.findUnique({
                where: { id: providerId },
            });
            if (!provider) {
                throw new common_1.NotFoundException(`Provider ${providerId} not found`);
            }
            const adapter = this.adapters[provider.adapterKey ?? ''];
            if (!adapter) {
                throw new common_1.ServiceUnavailableException(`No adapter registered for provider ${provider.name}`);
            }
            return adapter;
        }
    };
    return ProviderRouterService = _classThis;
})();
exports.ProviderRouterService = ProviderRouterService;
//# sourceMappingURL=provider-router.service.js.map