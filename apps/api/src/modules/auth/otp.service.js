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
exports.OtpService = void 0;
const common_1 = require("@nestjs/common");
const crypto = __importStar(require("crypto"));
const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 3;
let OtpService = (() => {
    let _classDecorators = [(0, common_1.Injectable)()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var OtpService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            OtpService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        logger = new common_1.Logger(OtpService.name);
        constructor(prisma) {
            this.prisma = prisma;
        }
        async generateAndSend(phone, purpose) {
            // Invalidate any existing OTPs for this phone+purpose
            await this.prisma.otpCode.updateMany({
                where: { phone, purpose, usedAt: null },
                data: { usedAt: new Date() },
            });
            const code = String(Math.floor(100000 + Math.random() * 900000));
            const codeHash = this.hashCode(code);
            const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
            await this.prisma.otpCode.create({
                data: { phone, code: codeHash, purpose, expiresAt },
            });
            // In production: send via SMS provider (Termii, etc.)
            // In dev: log to console (never log in production)
            if (process.env.NODE_ENV !== 'production') {
                this.logger.log(`OTP for ${phone} (${purpose}): ${code}`);
            }
            else {
                await this.sendSms(phone, `Your VTU Platform code: ${code}. Valid for 5 minutes.`);
            }
        }
        async verify(phone, code, purpose) {
            const otpRecord = await this.prisma.otpCode.findFirst({
                where: { phone, purpose, usedAt: null },
                orderBy: { createdAt: 'desc' },
            });
            if (!otpRecord) {
                throw new common_1.BadRequestException('No pending OTP found. Please request a new code.');
            }
            if (new Date() > otpRecord.expiresAt) {
                throw new common_1.BadRequestException('OTP has expired. Please request a new code.');
            }
            if (otpRecord.attempts >= MAX_ATTEMPTS) {
                throw new common_1.BadRequestException('Too many attempts. Please request a new code.');
            }
            const codeHash = this.hashCode(code);
            if (codeHash !== otpRecord.code) {
                // Increment attempts
                await this.prisma.otpCode.update({
                    where: { id: otpRecord.id },
                    data: { attempts: { increment: 1 } },
                });
                throw new common_1.BadRequestException('Invalid OTP code.');
            }
            // Mark as used
            await this.prisma.otpCode.update({
                where: { id: otpRecord.id },
                data: { usedAt: new Date() },
            });
        }
        hashCode(code) {
            return crypto.createHash('sha256').update(code).digest('hex');
        }
        async sendSms(phone, message) {
            // TODO: integrate Termii or other SMS provider
            // const apiKey = process.env.TERMII_API_KEY;
            this.logger.log(`[SMS] To: ${phone} | Message: ${message}`);
        }
    };
    return OtpService = _classThis;
})();
exports.OtpService = OtpService;
//# sourceMappingURL=otp.service.js.map