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
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const public_decorator_1 = require("../../common/decorators/public.decorator");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
let AuthController = (() => {
    let _classDecorators = [(0, swagger_1.ApiTags)('auth'), (0, common_1.Controller)('auth')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _register_decorators;
    let _login_decorators;
    let _requestOtp_decorators;
    let _verifyOtp_decorators;
    let _refreshTokens_decorators;
    let _logout_decorators;
    let _setPin_decorators;
    let _changePin_decorators;
    let _verifyPin_decorators;
    var AuthController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _register_decorators = [(0, public_decorator_1.Public)(), (0, common_1.Post)('register'), (0, common_1.HttpCode)(common_1.HttpStatus.CREATED), (0, throttler_1.Throttle)({ default: { limit: 3, ttl: 60_000 } }), (0, swagger_1.ApiOperation)({ summary: 'Register a new account' })];
            _login_decorators = [(0, public_decorator_1.Public)(), (0, common_1.Post)('login'), (0, common_1.HttpCode)(common_1.HttpStatus.OK), (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 60_000 } }), (0, swagger_1.ApiOperation)({ summary: 'Login with phone + password' })];
            _requestOtp_decorators = [(0, public_decorator_1.Public)(), (0, common_1.Post)('otp/request'), (0, common_1.HttpCode)(common_1.HttpStatus.OK), (0, throttler_1.Throttle)({ default: { limit: 3, ttl: 60_000 } }), (0, swagger_1.ApiOperation)({ summary: 'Request an OTP code' })];
            _verifyOtp_decorators = [(0, public_decorator_1.Public)(), (0, common_1.Post)('otp/verify'), (0, common_1.HttpCode)(common_1.HttpStatus.OK), (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 60_000 } }), (0, swagger_1.ApiOperation)({ summary: 'Verify OTP code' })];
            _refreshTokens_decorators = [(0, public_decorator_1.Public)(), (0, common_1.Post)('refresh'), (0, common_1.HttpCode)(common_1.HttpStatus.OK), (0, swagger_1.ApiOperation)({ summary: 'Refresh access token (rotates refresh token)' })];
            _logout_decorators = [(0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard), (0, common_1.Post)('logout'), (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT), (0, swagger_1.ApiBearerAuth)(), (0, swagger_1.ApiOperation)({ summary: 'Logout from current device' })];
            _setPin_decorators = [(0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard), (0, common_1.Post)('pin'), (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT), (0, swagger_1.ApiBearerAuth)(), (0, swagger_1.ApiOperation)({ summary: 'Set transaction PIN' })];
            _changePin_decorators = [(0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard), (0, common_1.Post)('pin/change'), (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT), (0, swagger_1.ApiBearerAuth)(), (0, swagger_1.ApiOperation)({ summary: 'Change transaction PIN' })];
            _verifyPin_decorators = [(0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard), (0, common_1.Post)('pin/verify'), (0, common_1.HttpCode)(common_1.HttpStatus.OK), (0, throttler_1.Throttle)({ default: { limit: 3, ttl: 60_000 } }), (0, swagger_1.ApiBearerAuth)(), (0, swagger_1.ApiOperation)({ summary: 'Verify PIN and get short-lived action token' })];
            __esDecorate(this, null, _register_decorators, { kind: "method", name: "register", static: false, private: false, access: { has: obj => "register" in obj, get: obj => obj.register }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _login_decorators, { kind: "method", name: "login", static: false, private: false, access: { has: obj => "login" in obj, get: obj => obj.login }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _requestOtp_decorators, { kind: "method", name: "requestOtp", static: false, private: false, access: { has: obj => "requestOtp" in obj, get: obj => obj.requestOtp }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _verifyOtp_decorators, { kind: "method", name: "verifyOtp", static: false, private: false, access: { has: obj => "verifyOtp" in obj, get: obj => obj.verifyOtp }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _refreshTokens_decorators, { kind: "method", name: "refreshTokens", static: false, private: false, access: { has: obj => "refreshTokens" in obj, get: obj => obj.refreshTokens }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _logout_decorators, { kind: "method", name: "logout", static: false, private: false, access: { has: obj => "logout" in obj, get: obj => obj.logout }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _setPin_decorators, { kind: "method", name: "setPin", static: false, private: false, access: { has: obj => "setPin" in obj, get: obj => obj.setPin }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _changePin_decorators, { kind: "method", name: "changePin", static: false, private: false, access: { has: obj => "changePin" in obj, get: obj => obj.changePin }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _verifyPin_decorators, { kind: "method", name: "verifyPin", static: false, private: false, access: { has: obj => "verifyPin" in obj, get: obj => obj.verifyPin }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AuthController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        auth = __runInitializers(this, _instanceExtraInitializers);
        otp;
        constructor(auth, otp) {
            this.auth = auth;
            this.otp = otp;
        }
        register(dto) {
            return this.auth.register(dto);
        }
        login(dto, req) {
            return this.auth.login(dto, req.ip);
        }
        requestOtp(dto) {
            return this.otp.generateAndSend(dto.phone, dto.purpose);
        }
        verifyOtp(dto) {
            return this.otp.verify(dto.phone, dto.code, dto.purpose);
        }
        refreshTokens(dto) {
            return this.auth.refreshTokens(dto);
        }
        logout(user, deviceId) {
            return this.auth.logout(user.sub, deviceId);
        }
        setPin(user, dto) {
            return this.auth.setPin(user.sub, dto);
        }
        changePin(user, dto) {
            return this.auth.changePin(user.sub, dto);
        }
        verifyPin(user, dto, req) {
            return this.auth.verifyPin(user.sub, dto, req.ip);
        }
    };
    return AuthController = _classThis;
})();
exports.AuthController = AuthController;
//# sourceMappingURL=auth.controller.js.map