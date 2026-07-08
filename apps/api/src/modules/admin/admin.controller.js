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
exports.AdminController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const audit_log_interceptor_1 = require("../../common/interceptors/audit-log.interceptor");
let AdminController = (() => {
    let _classDecorators = [(0, swagger_1.ApiTags)('admin'), (0, swagger_1.ApiBearerAuth)(), (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard), (0, roles_decorator_1.RequireRole)('super_admin', 'support'), (0, common_1.UseInterceptors)(audit_log_interceptor_1.AuditLogInterceptor), (0, common_1.Controller)('admin')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _listUsers_decorators;
    let _updateUserStatus_decorators;
    let _listProviders_decorators;
    let _updateProvider_decorators;
    let _listTransactions_decorators;
    let _listAuditLogs_decorators;
    var AdminController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _listUsers_decorators = [(0, common_1.Get)('users')];
            _updateUserStatus_decorators = [(0, common_1.Patch)('users/:id/status'), (0, common_1.HttpCode)(common_1.HttpStatus.OK), (0, audit_log_interceptor_1.AuditAction)('admin.user.status_change')];
            _listProviders_decorators = [(0, common_1.Get)('providers')];
            _updateProvider_decorators = [(0, common_1.Patch)('providers/:id'), (0, common_1.HttpCode)(common_1.HttpStatus.OK), (0, audit_log_interceptor_1.AuditAction)('admin.provider.update')];
            _listTransactions_decorators = [(0, common_1.Get)('transactions')];
            _listAuditLogs_decorators = [(0, common_1.Get)('audit-logs')];
            __esDecorate(this, null, _listUsers_decorators, { kind: "method", name: "listUsers", static: false, private: false, access: { has: obj => "listUsers" in obj, get: obj => obj.listUsers }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateUserStatus_decorators, { kind: "method", name: "updateUserStatus", static: false, private: false, access: { has: obj => "updateUserStatus" in obj, get: obj => obj.updateUserStatus }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _listProviders_decorators, { kind: "method", name: "listProviders", static: false, private: false, access: { has: obj => "listProviders" in obj, get: obj => obj.listProviders }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateProvider_decorators, { kind: "method", name: "updateProvider", static: false, private: false, access: { has: obj => "updateProvider" in obj, get: obj => obj.updateProvider }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _listTransactions_decorators, { kind: "method", name: "listTransactions", static: false, private: false, access: { has: obj => "listTransactions" in obj, get: obj => obj.listTransactions }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _listAuditLogs_decorators, { kind: "method", name: "listAuditLogs", static: false, private: false, access: { has: obj => "listAuditLogs" in obj, get: obj => obj.listAuditLogs }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AdminController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        admin = __runInitializers(this, _instanceExtraInitializers);
        constructor(admin) {
            this.admin = admin;
        }
        // Users
        listUsers(cursor, limit = 20, search) {
            return this.admin.listUsers({ cursor, limit: Number(limit), search });
        }
        updateUserStatus(id, body) {
            return this.admin.updateUserStatus(id, body.action, body.reason);
        }
        // Providers
        listProviders() {
            return this.admin.listProviders();
        }
        updateProvider(id, body) {
            return this.admin.updateProvider(id, body);
        }
        // Transactions
        listTransactions(cursor, limit = 20, userId, status, from, to) {
            return this.admin.listTransactions({ cursor, limit: Number(limit), userId, status, from, to });
        }
        // Audit logs
        listAuditLogs(cursor, limit = 20, action) {
            return this.admin.listAuditLogs({ cursor, limit: Number(limit), action });
        }
    };
    return AdminController = _classThis;
})();
exports.AdminController = AdminController;
//# sourceMappingURL=admin.controller.js.map