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
exports.PurchaseProcessor = void 0;
const bullmq_1 = require("@nestjs/bullmq");
const common_1 = require("@nestjs/common");
let PurchaseProcessor = (() => {
    let _classDecorators = [(0, bullmq_1.Processor)('purchases')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _classSuper = bullmq_1.WorkerHost;
    var PurchaseProcessor = class extends _classSuper {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            PurchaseProcessor = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        wallets;
        providerRouter;
        notifications;
        events;
        logger = new common_1.Logger(PurchaseProcessor.name);
        constructor(prisma, wallets, providerRouter, notifications, events) {
            super();
            this.prisma = prisma;
            this.wallets = wallets;
            this.providerRouter = providerRouter;
            this.notifications = notifications;
            this.events = events;
        }
        async process(job) {
            const { transactionId, userId, dto, idempotencyKey } = job.data;
            this.logger.log(`Processing purchase job: transactionId=${transactionId}`);
            // Move to PROVIDER_PENDING
            await this.appendEvent(transactionId, 'WALLET_DEBITED', 'PROVIDER_PENDING', 'system');
            await this.prisma.transaction.update({
                where: { id: transactionId },
                data: { status: 'PROVIDER_PENDING' },
            });
            this.events.emit('transaction.status.updated', { userId, transactionId, status: 'PROVIDER_PENDING' });
            try {
                const adapter = await this.providerRouter.getAdapter(dto.serviceType, dto.network);
                const result = await Promise.race([
                    adapter.purchase({
                        serviceType: dto.serviceType,
                        recipient: dto.recipient,
                        amountKobo: dto.amountKobo,
                        network: dto.network,
                        planId: dto.planId,
                    }, idempotencyKey),
                    // 30-second timeout
                    new Promise((_, reject) => setTimeout(() => reject(new Error('PROVIDER_TIMEOUT')), 30_000)),
                ]);
                if (result.status === 'success') {
                    // Success path
                    await this.prisma.$transaction([
                        this.prisma.transactionEvent.create({
                            data: { transactionId, fromStatus: 'PROVIDER_PENDING', toStatus: 'PROVIDER_SUCCESS', triggeredBy: 'system' },
                        }),
                        this.prisma.transactionEvent.create({
                            data: { transactionId, fromStatus: 'PROVIDER_SUCCESS', toStatus: 'COMPLETED', triggeredBy: 'system' },
                        }),
                        this.prisma.transaction.update({
                            where: { id: transactionId },
                            data: {
                                status: 'COMPLETED',
                                providerReference: result.providerReference,
                                metadata: { providerResponse: result.rawResponse },
                            },
                        }),
                    ]);
                    await this.notifications.createNotification(userId, {
                        title: 'Purchase Successful ✅',
                        body: `Your ${dto.serviceType} purchase of ₦${dto.amountKobo / 100} was successful.`,
                        type: 'success',
                    });
                    this.events.emit('transaction.status.updated', { userId, transactionId, status: 'COMPLETED' });
                    this.logger.log(`Purchase COMPLETED: transactionId=${transactionId}`);
                }
                else {
                    // Provider failure — refund
                    await this.handleFailure(transactionId, userId, dto.amountKobo, idempotencyKey, result.message ?? 'Provider declined');
                }
            }
            catch (error) {
                const isTimeout = error instanceof Error && error.message === 'PROVIDER_TIMEOUT';
                if (isTimeout) {
                    this.logger.warn(`Purchase TIMEOUT: transactionId=${transactionId}`);
                    await this.appendEvent(transactionId, 'PROVIDER_PENDING', 'TIMEOUT', 'system', { reason: 'Provider timeout after 30s' });
                    await this.appendEvent(transactionId, 'TIMEOUT', 'RECONCILING', 'system');
                    await this.prisma.transaction.update({
                        where: { id: transactionId },
                        data: { status: 'RECONCILING' },
                    });
                    this.events.emit('transaction.status.updated', { userId, transactionId, status: 'RECONCILING' });
                }
                else {
                    const errMsg = error instanceof Error ? error.message : 'Unknown error';
                    this.logger.error(`Purchase ERROR: transactionId=${transactionId} error=${errMsg}`);
                    await this.handleFailure(transactionId, userId, dto.amountKobo, idempotencyKey, errMsg);
                }
            }
        }
        async handleFailure(transactionId, userId, amountKobo, idempotencyKey, reason) {
            await this.appendEvent(transactionId, 'PROVIDER_PENDING', 'PROVIDER_FAILED', 'system', { reason });
            await this.prisma.transaction.update({
                where: { id: transactionId },
                data: { status: 'PROVIDER_FAILED' },
            });
            // Refund — credit wallet back
            const refundKey = `refund_${idempotencyKey}`;
            try {
                await this.wallets.creditWallet(userId, amountKobo, refundKey, 'refund', transactionId);
                await this.appendEvent(transactionId, 'PROVIDER_FAILED', 'REFUNDED', 'system');
                await this.prisma.transaction.update({
                    where: { id: transactionId },
                    data: { status: 'REFUNDED' },
                });
                await this.notifications.createNotification(userId, {
                    title: 'Purchase Failed — Refunded',
                    body: `Your ${amountKobo / 100} ₦ purchase failed. The amount has been refunded to your wallet.`,
                    type: 'warning',
                });
                this.events.emit('transaction.status.updated', { userId, transactionId, status: 'REFUNDED' });
            }
            catch (refundError) {
                const msg = refundError instanceof Error ? refundError.message : 'Unknown';
                this.logger.error(`REFUND FAILED transactionId=${transactionId}: ${msg}`);
                // Manual review required — leave in PROVIDER_FAILED state
            }
        }
        async appendEvent(transactionId, fromStatus, toStatus, triggeredBy, metadata) {
            await this.prisma.transactionEvent.create({
                data: {
                    transactionId,
                    fromStatus: fromStatus,
                    toStatus: toStatus,
                    triggeredBy,
                    ...(metadata ? { metadata: metadata } : {}),
                },
            });
        }
    };
    return PurchaseProcessor = _classThis;
})();
exports.PurchaseProcessor = PurchaseProcessor;
//# sourceMappingURL=purchase.processor.js.map