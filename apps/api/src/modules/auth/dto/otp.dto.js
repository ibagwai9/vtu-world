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
exports.OtpVerifyDto = exports.OtpRequestDto = void 0;
const class_validator_1 = require("class-validator");
const NIGERIAN_PHONE = /^(\+?234|0)[789][01]\d{8}$/;
let OtpRequestDto = (() => {
    let _phone_decorators;
    let _phone_initializers = [];
    let _phone_extraInitializers = [];
    let _purpose_decorators;
    let _purpose_initializers = [];
    let _purpose_extraInitializers = [];
    return class OtpRequestDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _phone_decorators = [(0, class_validator_1.IsString)(), (0, class_validator_1.Matches)(NIGERIAN_PHONE, { message: 'Enter a valid Nigerian phone number' })];
            _purpose_decorators = [(0, class_validator_1.IsIn)(['register', 'login', 'reset_password'])];
            __esDecorate(null, null, _phone_decorators, { kind: "field", name: "phone", static: false, private: false, access: { has: obj => "phone" in obj, get: obj => obj.phone, set: (obj, value) => { obj.phone = value; } }, metadata: _metadata }, _phone_initializers, _phone_extraInitializers);
            __esDecorate(null, null, _purpose_decorators, { kind: "field", name: "purpose", static: false, private: false, access: { has: obj => "purpose" in obj, get: obj => obj.purpose, set: (obj, value) => { obj.purpose = value; } }, metadata: _metadata }, _purpose_initializers, _purpose_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        phone = __runInitializers(this, _phone_initializers, void 0);
        purpose = (__runInitializers(this, _phone_extraInitializers), __runInitializers(this, _purpose_initializers, void 0));
        constructor() {
            __runInitializers(this, _purpose_extraInitializers);
        }
    };
})();
exports.OtpRequestDto = OtpRequestDto;
let OtpVerifyDto = (() => {
    let _phone_decorators;
    let _phone_initializers = [];
    let _phone_extraInitializers = [];
    let _code_decorators;
    let _code_initializers = [];
    let _code_extraInitializers = [];
    let _purpose_decorators;
    let _purpose_initializers = [];
    let _purpose_extraInitializers = [];
    return class OtpVerifyDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _phone_decorators = [(0, class_validator_1.IsString)(), (0, class_validator_1.Matches)(NIGERIAN_PHONE, { message: 'Enter a valid Nigerian phone number' })];
            _code_decorators = [(0, class_validator_1.IsString)(), (0, class_validator_1.Length)(6, 6, { message: 'OTP must be 6 digits' }), (0, class_validator_1.Matches)(/^\d{6}$/, { message: 'OTP must be numeric' })];
            _purpose_decorators = [(0, class_validator_1.IsIn)(['register', 'login', 'reset_password'])];
            __esDecorate(null, null, _phone_decorators, { kind: "field", name: "phone", static: false, private: false, access: { has: obj => "phone" in obj, get: obj => obj.phone, set: (obj, value) => { obj.phone = value; } }, metadata: _metadata }, _phone_initializers, _phone_extraInitializers);
            __esDecorate(null, null, _code_decorators, { kind: "field", name: "code", static: false, private: false, access: { has: obj => "code" in obj, get: obj => obj.code, set: (obj, value) => { obj.code = value; } }, metadata: _metadata }, _code_initializers, _code_extraInitializers);
            __esDecorate(null, null, _purpose_decorators, { kind: "field", name: "purpose", static: false, private: false, access: { has: obj => "purpose" in obj, get: obj => obj.purpose, set: (obj, value) => { obj.purpose = value; } }, metadata: _metadata }, _purpose_initializers, _purpose_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        phone = __runInitializers(this, _phone_initializers, void 0);
        code = (__runInitializers(this, _phone_extraInitializers), __runInitializers(this, _code_initializers, void 0));
        purpose = (__runInitializers(this, _code_extraInitializers), __runInitializers(this, _purpose_initializers, void 0));
        constructor() {
            __runInitializers(this, _purpose_extraInitializers);
        }
    };
})();
exports.OtpVerifyDto = OtpVerifyDto;
//# sourceMappingURL=otp.dto.js.map