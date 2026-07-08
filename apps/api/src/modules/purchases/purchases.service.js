"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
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
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.PurchasesService = void 0;
const common_1 = require("@nestjs/common");
const argon2 = __importStar(require("argon2"));
let PurchasesService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var PurchasesService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            PurchasesService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        wallets;
        providerRouter;
        purchaseQueue;
        logger = new common_1.Logger(PurchasesService.name);
        constructor(prisma, wallets, providerRouter, purchaseQueue) {
            this.prisma = prisma;
            this.wallets = wallets;
            this.providerRouter = providerRouter;
            this.purchaseQueue = purchaseQueue;
        }
        async validateRecipient(dto) {
            const adapter = await this.providerRouter.getAdapter(dto.serviceType, dto.network);
            return adapter.validateRecipient(dto.serviceType, dto.identifier, dto.network);
        }
        async purchase(userId, dto, idempotencyKey) {
            // 1. Idempotency check — return existing transaction if key was seen
            const existing = await this.prisma.transaction.findUnique({
                where: { idempotencyKey },
            });
            if (existing) {
                return {
                    transactionId: existing.id,
                    status: existing.status,
                    message: 'Transaction already exists',
                };
            }
            // 2. Verify PIN
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { pinHash: true },
            });
            if (!user?.pinHash) {
                throw new common_1.UnprocessableEntityException('Please set your transaction PIN first');
            }
            const pinValid = await argon2.verify(user.pinHash, dto.pin);
            if (!pinValid) {
                throw new common_1.UnprocessableEntityException('Invalid PIN');
            }
            // 3. Check wallet balance
            const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
            if (!wallet)
                throw new common_1.NotFoundException('Wallet not found');
            if (wallet.balanceKobo < BigInt(dto.amountKobo)) {
                throw new common_1.UnprocessableEntityException(`Insufficient balance. Available: ₦${Number(wallet.balanceKobo) / 100}`);
            }
            // 4. Atomic DB transaction: create txn record + debit wallet
            const transaction = await this.prisma.$transaction(async (tx) => {
                // Create transaction row
                const newTxn = await tx.transaction.create({
                    data: {
                        userId,
                        serviceType: dto.serviceType.toUpperCase(),
                        amountKobo: BigInt(dto.amountKobo),
                        recipient: dto.recipient,
                        network: dto.network,
                        status: 'INITIATED',
                        idempotencyKey,
                        metadata: dto.planId ? { planId: dto.planId } : undefined,
                    },
                });
                // Log INITIATED event
                await tx.transactionEvent.create({
                    data: {
                        transactionId: newTxn.id,
                        fromStatus: null,
                        toStatus: 'INITIATED',
                        triggeredBy: 'system',
                    },
                });
                // Debit wallet — uses separate prisma instance inside the outer tx
                // We do it manually here to stay inside the transaction
                const debitIdempotencyKey = `debit_${idempotencyKey}`;
                const newBalance = wallet.balanceKobo - BigInt(dto.amountKobo);
                await tx.ledgerEntry.create({
                    data: {
                        walletId: wallet.id,
                        amountKobo: BigInt(dto.amountKobo),
                        direction: 'DEBIT',
                        reason: 'purchase',
                        idempotencyKey: debitIdempotencyKey,
                        balanceAfterKobo: newBalance,
                        referenceTransactionId: newTxn.id,
                    },
                });
                await tx.wallet.update({
                    where: { id: wallet.id },
                    data: { balanceKobo: { decrement: BigInt(dto.amountKobo) } },
                });
                // Log WALLET_DEBITED event
                await tx.transactionEvent.create({
                    data: {
                        transactionId: newTxn.id,
                        fromStatus: 'INITIATED',
                        toStatus: 'WALLET_DEBITED',
                        triggeredBy: 'system',
                    },
                });
                // Update transaction status
                await tx.transaction.update({
                    where: { id: newTxn.id },
                    data: { status: 'WALLET_DEBITED' },
                });
                return newTxn;
            });
            // 5. Enqueue provider job (async — returns 202 immediately)
            await this.purchaseQueue.add('process-purchase', {
                transactionId: transaction.id,
                userId,
                dto: { ...dto, pin: '[REDACTED]' }, // never queue raw PIN
                idempotencyKey,
            }, {
                attempts: 3,
                backoff: { type: 'exponential', delay: 5000 },
                removeOnComplete: 100,
                removeOnFail: 50,
            });
            this.logger.log(`Purchase queued: transactionId=${transaction.id} userId=${userId}`);
            return {
                transactionId: transaction.id,
                status: 'WALLET_DEBITED',
                message: 'Purchase initiated. Processing with provider.',
            };
        }
        async getPurchase(userId, transactionId) {
            const txn = await this.prisma.transaction.findFirst({
                where: { id: transactionId, userId },
                include: {
                    events: { orderBy: { createdAt: 'asc' } },
                    product: true,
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
                events: txn.events.map((e) => ({
                    fromStatus: e.fromStatus,
                    toStatus: e.toStatus,
                    createdAt: e.createdAt.toISOString(),
                })),
            };
        }
    };
    return PurchasesService = _classThis;
})();
exports.PurchasesService = PurchasesService;
//# sourceMappingURL=purchases.service.js.map