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
exports.TransactionsService = void 0;
const common_1 = require("@nestjs/common");
let TransactionsService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var TransactionsService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            TransactionsService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        async findMany(userId, opts) {
            const limit = Math.min(opts.limit ?? 20, 50);
            const where = {
                userId,
                ...(opts.serviceType ? { serviceType: opts.serviceType.toUpperCase() } : {}),
                ...(opts.status ? { status: opts.status.toUpperCase() } : {}),
            };
            const items = await this.prisma.transaction.findMany({
                where,
                take: limit + 1,
                ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    serviceType: true,
                    amountKobo: true,
                    status: true,
                    recipient: true,
                    network: true,
                    createdAt: true,
                },
            });
            const hasMore = items.length > limit;
            const page = hasMore ? items.slice(0, limit) : items;
            return {
                items: page.map((t) => ({
                    ...t,
                    amountKobo: Number(t.amountKobo),
                    createdAt: t.createdAt.toISOString(),
                })),
                nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
                hasMore,
            };
        }
        async findById(userId, id) {
            const txn = await this.prisma.transaction.findFirst({
                where: { id, userId },
                include: {
                    events: { orderBy: { createdAt: 'asc' } },
                    product: { select: { name: true, priceKobo: true, validity: true, serviceType: true, network: true } },
                },
            });
            if (!txn)
                throw new common_1.NotFoundException('Transaction not found');
            return {
                id: txn.id,
                serviceType: txn.serviceType,
                amountKobo: Number(txn.amountKobo),
                status: txn.status,
                recipient: txn.recipient,
                network: txn.network,
                providerReference: txn.providerReference,
                createdAt: txn.createdAt.toISOString(),
                product: txn.product
                    ? {
                        name: txn.product.name,
                        priceKobo: Number(txn.product.priceKobo),
                        validity: txn.product.validity,
                    }
                    : null,
                events: txn.events.map((e) => ({
                    id: e.id,
                    fromStatus: e.fromStatus,
                    toStatus: e.toStatus,
                    createdAt: e.createdAt.toISOString(),
                })),
            };
        }
    };
    return TransactionsService = _classThis;
})();
exports.TransactionsService = TransactionsService;
//# sourceMappingURL=transactions.service.js.map