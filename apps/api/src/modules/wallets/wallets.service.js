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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletsService = void 0;
const common_1 = require("@nestjs/common");
const crypto = __importStar(require("crypto"));
const axios_1 = __importDefault(require("axios"));
let WalletsService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var WalletsService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            WalletsService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        events;
        logger = new common_1.Logger(WalletsService.name);
        constructor(prisma, events) {
            this.prisma = prisma;
            this.events = events;
        }
        async getBalance(userId) {
            const wallet = await this.prisma.wallet.findUnique({
                where: { userId },
                select: { id: true, balanceKobo: true, currency: true, updatedAt: true },
            });
            if (!wallet)
                throw new common_1.NotFoundException('Wallet not found');
            return {
                id: wallet.id,
                balanceKobo: Number(wallet.balanceKobo), // BigInt → number for JSON
                currency: wallet.currency,
                updatedAt: wallet.updatedAt.toISOString(),
            };
        }
        async initiateFunding(userId, amountKobo) {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { phone: true, email: true },
            });
            if (!user)
                throw new common_1.NotFoundException('User not found');
            const reference = `fund_${userId}_${Date.now()}`;
            // Paystack Initialize Transaction
            const response = await axios_1.default.post('https://api.paystack.co/transaction/initialize', {
                email: user.email ?? `${user.phone}@vtu.app`,
                amount: amountKobo, // Paystack uses kobo already
                reference,
                metadata: { userId },
            }, {
                headers: {
                    Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY ?? ''}`,
                    'Content-Type': 'application/json',
                },
            });
            return {
                paymentUrl: response.data.data.authorization_url,
                reference,
                amountKobo,
            };
        }
        async processWebhook(rawBody, signature) {
            // Verify Paystack HMAC-SHA512 signature
            const expectedSig = crypto
                .createHmac('sha512', process.env.PAYSTACK_WEBHOOK_SECRET ?? '')
                .update(rawBody)
                .digest('hex');
            if (signature !== expectedSig) {
                this.logger.warn('Webhook signature verification failed');
                throw new common_1.UnprocessableEntityException('Invalid webhook signature');
            }
            const event = JSON.parse(rawBody.toString());
            if (event.event !== 'charge.success')
                return;
            if (event.data.status !== 'success')
                return;
            const { reference, amount, metadata } = event.data;
            const userId = metadata?.userId;
            if (!userId) {
                this.logger.error(`Webhook missing userId in metadata: reference=${reference}`);
                return;
            }
            await this.creditWallet(userId, amount, reference, 'wallet_fund');
        }
        /**
         * Credit a wallet.
         * MUST insert ledger_entry + update wallet.balanceKobo in ONE transaction.
         * Idempotent: duplicate idempotencyKey → no-op, returns existing entry.
         */
        async creditWallet(userId, amountKobo, idempotencyKey, reason, transactionId) {
            // Idempotency check
            const existing = await this.prisma.ledgerEntry.findUnique({
                where: { idempotencyKey },
            });
            if (existing) {
                this.logger.debug(`Duplicate credit idempotency key: ${idempotencyKey} — skipping`);
                return;
            }
            const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
            if (!wallet)
                throw new common_1.NotFoundException('Wallet not found');
            const newBalance = wallet.balanceKobo + BigInt(amountKobo);
            // DBA Rule: MUST be one atomic transaction
            await this.prisma.$transaction([
                this.prisma.ledgerEntry.create({
                    data: {
                        walletId: wallet.id,
                        amountKobo: BigInt(amountKobo),
                        direction: 'CREDIT',
                        reason,
                        idempotencyKey,
                        balanceAfterKobo: newBalance,
                        ...(transactionId ? { referenceTransactionId: transactionId } : {}),
                    },
                }),
                this.prisma.wallet.update({
                    where: { id: wallet.id },
                    data: { balanceKobo: { increment: BigInt(amountKobo) } },
                }),
            ]);
            // Emit realtime event for WebSocket push
            this.events.emit('wallet.balance.updated', {
                userId,
                balanceKobo: Number(newBalance),
            });
        }
        /**
         * Debit a wallet.
         * MUST insert ledger_entry + update wallet.balanceKobo in ONE transaction.
         * Throws if insufficient balance.
         */
        async debitWallet(userId, amountKobo, transactionId, idempotencyKey) {
            const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
            if (!wallet)
                throw new common_1.NotFoundException('Wallet not found');
            if (wallet.balanceKobo < BigInt(amountKobo)) {
                throw new common_1.UnprocessableEntityException(`Insufficient balance. Available: ${Number(wallet.balanceKobo)} kobo`);
            }
            const newBalance = wallet.balanceKobo - BigInt(amountKobo);
            await this.prisma.$transaction([
                this.prisma.ledgerEntry.create({
                    data: {
                        walletId: wallet.id,
                        amountKobo: BigInt(amountKobo),
                        direction: 'DEBIT',
                        reason: 'purchase',
                        idempotencyKey,
                        balanceAfterKobo: newBalance,
                        referenceTransactionId: transactionId,
                    },
                }),
                this.prisma.wallet.update({
                    where: { id: wallet.id },
                    data: { balanceKobo: { decrement: BigInt(amountKobo) } },
                }),
            ]);
            this.events.emit('wallet.balance.updated', {
                userId,
                balanceKobo: Number(newBalance),
            });
        }
    };
    return WalletsService = _classThis;
})();
exports.WalletsService = WalletsService;
//# sourceMappingURL=wallets.service.js.map