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
exports.TokenService = void 0;
const common_1 = require("@nestjs/common");
const crypto = __importStar(require("crypto"));
const crypto_1 = require("crypto");
const REFRESH_EXPIRES_DAYS = 30;
let TokenService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var TokenService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            TokenService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        jwt;
        prisma;
        logger = new common_1.Logger(TokenService.name);
        constructor(jwt, prisma) {
            this.jwt = jwt;
            this.prisma = prisma;
        }
        async issueTokens(user, deviceId, deviceName, ipAddress) {
            // Fetch user roles for JWT payload
            const userWithRoles = await this.prisma.user.findUnique({
                where: { id: user.id },
                include: { roleAssignments: { include: { role: true } } },
            });
            const roles = (userWithRoles?.roleAssignments ?? []).map((ra) => ra.role.name);
            const payload = { sub: user.id, phone: user.phone, roles };
            const accessToken = this.jwt.sign(payload);
            // Generate raw refresh token, store hashed
            const rawRefreshToken = (0, crypto_1.randomUUID)();
            const tokenHash = this.hashToken(rawRefreshToken);
            const expiresAt = new Date(Date.now() + REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
            // Revoke existing refresh token for this device (one session per device)
            await this.prisma.refreshToken.updateMany({
                where: { userId: user.id, deviceId, revokedAt: null },
                data: { revokedAt: new Date() },
            });
            await this.prisma.refreshToken.create({
                data: {
                    userId: user.id,
                    tokenHash,
                    deviceId,
                    deviceName,
                    ipAddress,
                    expiresAt,
                },
            });
            return {
                accessToken,
                refreshToken: rawRefreshToken,
                expiresIn: 15 * 60, // 15 minutes in seconds
            };
        }
        async rotateRefreshToken(rawToken, deviceId) {
            const tokenHash = this.hashToken(rawToken);
            const stored = await this.prisma.refreshToken.findUnique({
                where: { tokenHash },
                include: { user: true },
            });
            if (!stored) {
                throw new common_1.UnauthorizedException('Invalid refresh token');
            }
            // Reuse detection: if already revoked, revoke ALL sessions (security breach)
            if (stored.revokedAt !== null) {
                this.logger.warn(`Refresh token reuse detected for userId=${stored.userId}`);
                await this.revokeFamily(stored.userId);
                throw new common_1.UnauthorizedException('Session expired. Please log in again.');
            }
            if (new Date() > stored.expiresAt) {
                await this.prisma.refreshToken.update({
                    where: { id: stored.id },
                    data: { revokedAt: new Date() },
                });
                throw new common_1.UnauthorizedException('Refresh token expired. Please log in again.');
            }
            // Revoke old token
            await this.prisma.refreshToken.update({
                where: { id: stored.id },
                data: { revokedAt: new Date() },
            });
            // Issue new token pair
            const tokens = await this.issueTokens({ id: stored.userId, phone: stored.user.phone }, deviceId);
            return { ...tokens, userId: stored.userId };
        }
        async revokeDevice(userId, deviceId) {
            await this.prisma.refreshToken.updateMany({
                where: { userId, deviceId, revokedAt: null },
                data: { revokedAt: new Date() },
            });
        }
        async revokeFamily(userId) {
            await this.prisma.refreshToken.updateMany({
                where: { userId, revokedAt: null },
                data: { revokedAt: new Date() },
            });
        }
        hashToken(token) {
            return crypto.createHash('sha256').update(token).digest('hex');
        }
    };
    return TokenService = _classThis;
})();
exports.TokenService = TokenService;
//# sourceMappingURL=token.service.js.map