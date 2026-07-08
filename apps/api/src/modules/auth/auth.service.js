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
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const argon2 = __importStar(require("argon2"));
const crypto_1 = require("crypto");
const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCKOUT_MINUTES = 15;
let AuthService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var AuthService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AuthService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        otp;
        tokens;
        jwt;
        logger = new common_1.Logger(AuthService.name);
        constructor(prisma, otp, tokens, jwt) {
            this.prisma = prisma;
            this.otp = otp;
            this.tokens = tokens;
            this.jwt = jwt;
        }
        async register(dto) {
            // Check phone uniqueness
            const exists = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
            if (exists) {
                throw new common_1.ConflictException('An account with this phone number already exists');
            }
            const passwordHash = await argon2.hash(dto.password);
            // Create user + wallet in ONE transaction (DBA rule)
            await this.prisma.$transaction(async (tx) => {
                const user = await tx.user.create({
                    data: { phone: dto.phone, passwordHash },
                });
                await tx.wallet.create({
                    data: { userId: user.id, balanceKobo: BigInt(0) },
                });
                // Handle referral code
                if (dto.referralCode) {
                    const referrer = await tx.user.findFirst({
                        where: { phone: dto.referralCode }, // referral code = referrer's phone simplified
                    });
                    if (referrer) {
                        await tx.referral.create({
                            data: {
                                referrerId: referrer.id,
                                referredId: user.id,
                                code: dto.referralCode,
                                status: 'pending',
                            },
                        });
                    }
                }
            });
            // Send OTP for phone verification
            await this.otp.generateAndSend(dto.phone, 'register');
            return { message: 'Account created. Please verify your phone number.' };
        }
        async login(dto, ipAddress) {
            const user = await this.prisma.user.findUnique({
                where: { phone: dto.phone },
            });
            if (!user) {
                // Constant-time response to prevent user enumeration
                await argon2.hash('dummy_password');
                throw new common_1.UnauthorizedException('Invalid phone number or password');
            }
            if (user.isSuspended) {
                throw new common_1.ForbiddenException('Your account has been suspended. Please contact support.');
            }
            const passwordValid = await argon2.verify(user.passwordHash, dto.password);
            if (!passwordValid) {
                throw new common_1.UnauthorizedException('Invalid phone number or password');
            }
            // Update last login
            await this.prisma.user.update({
                where: { id: user.id },
                data: { lastLoginAt: new Date() },
            });
            const issued = await this.tokens.issueTokens({ id: user.id, phone: user.phone }, dto.deviceId, dto.deviceName, ipAddress);
            return {
                ...issued,
                user: this.toUserProfile(user),
            };
        }
        async refreshTokens(dto) {
            const result = await this.tokens.rotateRefreshToken(dto.refreshToken, dto.deviceId);
            const { userId: _userId, ...tokens } = result;
            return tokens;
        }
        async logout(userId, deviceId) {
            await this.tokens.revokeDevice(userId, deviceId);
        }
        async setPin(userId, dto) {
            const pinHash = await argon2.hash(dto.pin);
            await this.prisma.user.update({
                where: { id: userId },
                data: { pinHash },
            });
        }
        async changePin(userId, dto) {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { pinHash: true },
            });
            if (!user?.pinHash) {
                throw new common_1.BadRequestException('No PIN set. Use POST /auth/pin to set one first.');
            }
            const currentPinValid = await argon2.verify(user.pinHash, dto.currentPin);
            if (!currentPinValid) {
                throw new common_1.UnauthorizedException('Current PIN is incorrect');
            }
            const newPinHash = await argon2.hash(dto.newPin);
            await this.prisma.user.update({
                where: { id: userId },
                data: { pinHash: newPinHash },
            });
        }
        async verifyPin(userId, dto, ipAddress) {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { pinHash: true },
            });
            if (!user?.pinHash) {
                throw new common_1.BadRequestException('No PIN set. Please set your PIN first.');
            }
            // Check lockout: count recent failures (last 24h)
            const recentFailures = await this.prisma.pinAttempt.count({
                where: {
                    userId,
                    success: false,
                    createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
                },
            });
            if (recentFailures >= PIN_MAX_ATTEMPTS) {
                const latestFailure = await this.prisma.pinAttempt.findFirst({
                    where: { userId, success: false },
                    orderBy: { createdAt: 'desc' },
                });
                const lockoutEnd = latestFailure
                    ? new Date(latestFailure.createdAt.getTime() + PIN_LOCKOUT_MINUTES * 60 * 1000)
                    : new Date();
                if (new Date() < lockoutEnd) {
                    throw new common_1.ForbiddenException(`PIN locked due to too many failed attempts. Try again after ${lockoutEnd.toISOString()}`);
                }
            }
            const pinValid = await argon2.verify(user.pinHash, dto.pin);
            // Record attempt (never log the pin itself)
            await this.prisma.pinAttempt.create({
                data: { userId, success: pinValid, ipAddress },
            });
            if (!pinValid) {
                const remaining = PIN_MAX_ATTEMPTS - recentFailures - 1;
                throw new common_1.UnauthorizedException(`Incorrect PIN. ${remaining > 0 ? `${remaining} attempts remaining.` : 'Account locked.'}`);
            }
            // Issue short-lived single-use action token (5 minutes)
            const actionToken = this.jwt.sign({ sub: userId, purpose: 'action', jti: (0, crypto_1.randomUUID)() }, { expiresIn: '5m' });
            return { actionToken };
        }
        toUserProfile(user) {
            return {
                id: user.id,
                phone: user.phone,
                email: user.email,
                kycTier: user.kycTier,
                isActive: user.isActive,
                createdAt: user.createdAt.toISOString(),
            };
        }
    };
    return AuthService = _classThis;
})();
exports.AuthService = AuthService;
//# sourceMappingURL=auth.service.js.map