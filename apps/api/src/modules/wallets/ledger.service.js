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
exports.LedgerService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
let LedgerService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _runDailyReconciliation_decorators;
    var LedgerService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _runDailyReconciliation_decorators = [(0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_DAY_AT_2AM)];
            __esDecorate(this, null, _runDailyReconciliation_decorators, { kind: "method", name: "runDailyReconciliation", static: false, private: false, access: { has: obj => "runDailyReconciliation" in obj, get: obj => obj.runDailyReconciliation }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            LedgerService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma = __runInitializers(this, _instanceExtraInitializers);
        logger = new common_1.Logger(LedgerService.name);
        constructor(prisma) {
            this.prisma = prisma;
        }
        async getEntries(userId, cursor, limit = 20) {
            const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
            if (!wallet)
                return { items: [], nextCursor: null };
            const entries = await this.prisma.ledgerEntry.findMany({
                where: { walletId: wallet.id },
                take: limit + 1,
                ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    amountKobo: true,
                    direction: true,
                    reason: true,
                    balanceAfterKobo: true,
                    referenceTransactionId: true,
                    createdAt: true,
                },
            });
            const hasMore = entries.length > limit;
            const items = hasMore ? entries.slice(0, limit) : entries;
            const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;
            return {
                items: items.map((e) => ({
                    id: e.id,
                    amountKobo: Number(e.amountKobo),
                    direction: e.direction,
                    reason: e.reason,
                    balanceAfterKobo: Number(e.balanceAfterKobo),
                    transactionId: e.referenceTransactionId,
                    createdAt: e.createdAt.toISOString(),
                })),
                nextCursor,
            };
        }
        async reconcile(walletId) {
            const [wallet, ledgerAgg] = await Promise.all([
                this.prisma.wallet.findUnique({ where: { id: walletId }, select: { balanceKobo: true } }),
                this.prisma.ledgerEntry.groupBy({
                    by: ['direction'],
                    where: { walletId },
                    _sum: { amountKobo: true },
                }),
            ]);
            if (!wallet) {
                return { matches: false, ledgerSum: BigInt(0), walletBalance: BigInt(0), delta: BigInt(0) };
            }
            let credits = BigInt(0);
            let debits = BigInt(0);
            for (const row of ledgerAgg) {
                if (row.direction === 'CREDIT')
                    credits = row._sum.amountKobo ?? BigInt(0);
                if (row.direction === 'DEBIT')
                    debits = row._sum.amountKobo ?? BigInt(0);
            }
            const ledgerSum = credits - debits;
            const walletBalance = wallet.balanceKobo;
            const delta = walletBalance - ledgerSum;
            return {
                matches: delta === BigInt(0),
                ledgerSum,
                walletBalance,
                delta,
            };
        }
        /** Runs nightly at 2 AM to check all wallets for ledger discrepancies */
        async runDailyReconciliation() {
            this.logger.log('Starting daily ledger reconciliation...');
            const wallets = await this.prisma.wallet.findMany({ select: { id: true, userId: true } });
            let mismatches = 0;
            for (const wallet of wallets) {
                const result = await this.reconcile(wallet.id);
                if (!result.matches) {
                    mismatches++;
                    this.logger.error(`RECONCILIATION MISMATCH walletId=${wallet.id} userId=${wallet.userId} ` +
                        `ledger=${result.ledgerSum} balance=${result.walletBalance} delta=${result.delta}`);
                    // TODO: alert via email/Slack, freeze wallet for manual review
                }
            }
            this.logger.log(`Reconciliation complete. ${wallets.length} wallets checked. ${mismatches} mismatches.`);
        }
    };
    return LedgerService = _classThis;
})();
exports.LedgerService = LedgerService;
//# sourceMappingURL=ledger.service.js.map