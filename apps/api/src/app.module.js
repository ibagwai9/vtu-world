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
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const throttler_1 = require("@nestjs/throttler");
const event_emitter_1 = require("@nestjs/event-emitter");
const schedule_1 = require("@nestjs/schedule");
const prisma_module_1 = require("./prisma/prisma.module");
const auth_module_1 = require("./modules/auth/auth.module");
const users_module_1 = require("./modules/users/users.module");
const wallets_module_1 = require("./modules/wallets/wallets.module");
const ledger_module_1 = require("./modules/ledger/ledger.module");
const transactions_module_1 = require("./modules/transactions/transactions.module");
const providers_module_1 = require("./modules/providers/providers.module");
const airtime_module_1 = require("./modules/airtime/airtime.module");
const data_module_1 = require("./modules/data/data.module");
const cable_tv_module_1 = require("./modules/cable-tv/cable-tv.module");
const electricity_module_1 = require("./modules/electricity/electricity.module");
const education_module_1 = require("./modules/education/education.module");
const notifications_module_1 = require("./modules/notifications/notifications.module");
const referrals_module_1 = require("./modules/referrals/referrals.module");
const themes_module_1 = require("./modules/themes/themes.module");
const admin_module_1 = require("./modules/admin/admin.module");
const audit_log_module_1 = require("./modules/audit-log/audit-log.module");
const webhooks_module_1 = require("./modules/webhooks/webhooks.module");
const realtime_gateway_1 = require("./gateways/realtime.gateway");
let AppModule = (() => {
    let _classDecorators = [(0, common_1.Module)({
            imports: [
                // Config — available globally
                config_1.ConfigModule.forRoot({
                    isGlobal: true,
                    envFilePath: ['.env.local', '.env'],
                }),
                // Rate limiting (Redis-backed in production)
                throttler_1.ThrottlerModule.forRoot([
                    {
                        name: 'global',
                        ttl: 60_000, // 60 seconds
                        limit: 100,
                    },
                ]),
                // Event emitter for domain events
                event_emitter_1.EventEmitterModule.forRoot({ wildcard: true }),
                // Cron jobs
                schedule_1.ScheduleModule.forRoot(),
                // Core
                prisma_module_1.PrismaModule,
                // Feature modules
                auth_module_1.AuthModule,
                users_module_1.UsersModule,
                wallets_module_1.WalletsModule,
                ledger_module_1.LedgerModule,
                transactions_module_1.TransactionsModule,
                providers_module_1.ProvidersModule,
                // Purchase modules
                airtime_module_1.AirtimeModule,
                data_module_1.DataModule,
                cable_tv_module_1.CableTvModule,
                electricity_module_1.ElectricityModule,
                education_module_1.EducationModule,
                // User features
                notifications_module_1.NotificationsModule,
                referrals_module_1.ReferralsModule,
                themes_module_1.ThemesModule,
                // Admin
                admin_module_1.AdminModule,
                audit_log_module_1.AuditLogModule,
                // Webhooks
                webhooks_module_1.WebhooksModule,
            ],
            providers: [realtime_gateway_1.RealtimeGateway],
        })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var AppModule = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AppModule = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
    };
    return AppModule = _classThis;
})();
exports.AppModule = AppModule;
//# sourceMappingURL=app.module.js.map