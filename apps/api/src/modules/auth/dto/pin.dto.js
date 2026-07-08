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
exports.VerifyPinDto = exports.ChangePinDto = exports.SetPinDto = void 0;
const class_validator_1 = require("class-validator");
let SetPinDto = (() => {
    let _pin_decorators;
    let _pin_initializers = [];
    let _pin_extraInitializers = [];
    return class SetPinDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _pin_decorators = [(0, class_validator_1.IsString)(), (0, class_validator_1.Length)(6, 6, { message: 'PIN must be exactly 6 digits' }), (0, class_validator_1.Matches)(/^\d{6}$/, { message: 'PIN must be numeric' })];
            __esDecorate(null, null, _pin_decorators, { kind: "field", name: "pin", static: false, private: false, access: { has: obj => "pin" in obj, get: obj => obj.pin, set: (obj, value) => { obj.pin = value; } }, metadata: _metadata }, _pin_initializers, _pin_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        pin = __runInitializers(this, _pin_initializers, void 0);
        constructor() {
            __runInitializers(this, _pin_extraInitializers);
        }
    };
})();
exports.SetPinDto = SetPinDto;
let ChangePinDto = (() => {
    let _currentPin_decorators;
    let _currentPin_initializers = [];
    let _currentPin_extraInitializers = [];
    let _newPin_decorators;
    let _newPin_initializers = [];
    let _newPin_extraInitializers = [];
    return class ChangePinDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _currentPin_decorators = [(0, class_validator_1.IsString)(), (0, class_validator_1.Length)(6, 6), (0, class_validator_1.Matches)(/^\d{6}$/)];
            _newPin_decorators = [(0, class_validator_1.IsString)(), (0, class_validator_1.Length)(6, 6, { message: 'New PIN must be exactly 6 digits' }), (0, class_validator_1.Matches)(/^\d{6}$/, { message: 'PIN must be numeric' })];
            __esDecorate(null, null, _currentPin_decorators, { kind: "field", name: "currentPin", static: false, private: false, access: { has: obj => "currentPin" in obj, get: obj => obj.currentPin, set: (obj, value) => { obj.currentPin = value; } }, metadata: _metadata }, _currentPin_initializers, _currentPin_extraInitializers);
            __esDecorate(null, null, _newPin_decorators, { kind: "field", name: "newPin", static: false, private: false, access: { has: obj => "newPin" in obj, get: obj => obj.newPin, set: (obj, value) => { obj.newPin = value; } }, metadata: _metadata }, _newPin_initializers, _newPin_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        currentPin = __runInitializers(this, _currentPin_initializers, void 0);
        newPin = (__runInitializers(this, _currentPin_extraInitializers), __runInitializers(this, _newPin_initializers, void 0));
        constructor() {
            __runInitializers(this, _newPin_extraInitializers);
        }
    };
})();
exports.ChangePinDto = ChangePinDto;
let VerifyPinDto = (() => {
    let _pin_decorators;
    let _pin_initializers = [];
    let _pin_extraInitializers = [];
    return class VerifyPinDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _pin_decorators = [(0, class_validator_1.IsString)(), (0, class_validator_1.Length)(6, 6, { message: 'PIN must be exactly 6 digits' }), (0, class_validator_1.Matches)(/^\d{6}$/, { message: 'PIN must be numeric' })];
            __esDecorate(null, null, _pin_decorators, { kind: "field", name: "pin", static: false, private: false, access: { has: obj => "pin" in obj, get: obj => obj.pin, set: (obj, value) => { obj.pin = value; } }, metadata: _metadata }, _pin_initializers, _pin_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        pin = __runInitializers(this, _pin_initializers, void 0);
        constructor() {
            __runInitializers(this, _pin_extraInitializers);
        }
    };
})();
exports.VerifyPinDto = VerifyPinDto;
//# sourceMappingURL=pin.dto.js.map