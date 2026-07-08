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
exports.AdminService = void 0;
const common_1 = require("@nestjs/common");
let AdminService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var AdminService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AdminService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        // ── Users ────────────────────────────────────────────────────────────────
        async listUsers(opts) {
            const limit = Math.min(opts.limit ?? 20, 100);
            const items = await this.prisma.user.findMany({
                take: limit + 1,
                ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
                ...(opts.search ? { where: { phone: { contains: opts.search } } } : {}),
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true, phone: true, email: true, kycTier: true,
                    isActive: true, isSuspended: true, lastLoginAt: true, createdAt: true,
                },
            });
            const hasMore = items.length > limit;
            const page = hasMore ? items.slice(0, limit) : items;
            return {
                items: page.map((u) => ({
                    ...u,
                    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
                    createdAt: u.createdAt.toISOString(),
                })),
                nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
            };
        }
        async updateUserStatus(targetUserId, action, reason) {
            const user = await this.prisma.user.findUnique({ where: { id: targetUserId } });
            if (!user)
                throw new common_1.NotFoundException('User not found');
            return this.prisma.user.update({
                where: { id: targetUserId },
                data: {
                    isSuspended: action === 'suspend',
                    suspendedAt: action === 'suspend' ? new Date() : null,
                    suspendReason: action === 'suspend' ? (reason ?? null) : null,
                    isActive: action !== 'suspend',
                },
                select: { id: true, isSuspended: true, isActive: true },
            });
        }
        // ── Providers ────────────────────────────────────────────────────────────
        async listProviders() {
            return this.prisma.provider.findMany({
                select: { id: true, name: true, adapterKey: true, isActive: true, sandboxMode: true },
                orderBy: { name: 'asc' },
            });
        }
        async updateProvider(providerId, data) {
            const provider = await this.prisma.provider.findUnique({ where: { id: providerId } });
            if (!provider)
                throw new common_1.NotFoundException('Provider not found');
            return this.prisma.provider.update({
                where: { id: providerId },
                data,
                select: { id: true, name: true, isActive: true, sandboxMode: true },
            });
        }
        // ── Transactions ─────────────────────────────────────────────────────────
        async listTransactions(opts) {
            const limit = Math.min(opts.limit ?? 20, 100);
            const items = await this.prisma.transaction.findMany({
                take: limit + 1,
                ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
                where: {
                    ...(opts.userId ? { userId: opts.userId } : {}),
                    ...(opts.status ? { status: opts.status.toUpperCase() } : {}),
                    ...(opts.from || opts.to
                        ? {
                            createdAt: {
                                ...(opts.from ? { gte: new Date(opts.from) } : {}),
                                ...(opts.to ? { lte: new Date(opts.to) } : {}),
                            },
                        }
                        : {}),
                },
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true, serviceType: true, amountKobo: true, status: true,
                    recipient: true, userId: true, createdAt: true,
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
            };
        }
        // ── Audit Logs ────────────────────────────────────────────────────────────
        async listAuditLogs(opts) {
            const limit = Math.min(opts.limit ?? 20, 100);
            const items = await this.prisma.auditLog.findMany({
                take: limit + 1,
                ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
                ...(opts.action ? { where: { action: { contains: opts.action } } } : {}),
                orderBy: { createdAt: 'desc' },
                select: { id: true, userId: true, action: true, metadata: true, createdAt: true },
            });
            const hasMore = items.length > limit;
            const page = hasMore ? items.slice(0, limit) : items;
            return {
                items: page.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
                nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
            };
        }
    };
    return AdminService = _classThis;
})();
exports.AdminService = AdminService;
//# sourceMappingURL=admin.service.js.map