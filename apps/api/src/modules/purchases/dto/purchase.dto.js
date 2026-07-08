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
exports.PurchaseDto = exports.ValidateRecipientDto = void 0;
const class_validator_1 = require("class-validator");
let ValidateRecipientDto = (() => {
    let _serviceType_decorators;
    let _serviceType_initializers = [];
    let _serviceType_extraInitializers = [];
    let _identifier_decorators;
    let _identifier_initializers = [];
    let _identifier_extraInitializers = [];
    let _network_decorators;
    let _network_initializers = [];
    let _network_extraInitializers = [];
    return class ValidateRecipientDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _serviceType_decorators = [(0, class_validator_1.IsIn)(['airtime', 'data', 'cable', 'electricity', 'education'])];
            _identifier_decorators = [(0, class_validator_1.IsString)(), (0, class_validator_1.IsNotEmpty)()];
            _network_decorators = [(0, class_validator_1.IsOptional)(), (0, class_validator_1.IsString)()];
            __esDecorate(null, null, _serviceType_decorators, { kind: "field", name: "serviceType", static: false, private: false, access: { has: obj => "serviceType" in obj, get: obj => obj.serviceType, set: (obj, value) => { obj.serviceType = value; } }, metadata: _metadata }, _serviceType_initializers, _serviceType_extraInitializers);
            __esDecorate(null, null, _identifier_decorators, { kind: "field", name: "identifier", static: false, private: false, access: { has: obj => "identifier" in obj, get: obj => obj.identifier, set: (obj, value) => { obj.identifier = value; } }, metadata: _metadata }, _identifier_initializers, _identifier_extraInitializers);
            __esDecorate(null, null, _network_decorators, { kind: "field", name: "network", static: false, private: false, access: { has: obj => "network" in obj, get: obj => obj.network, set: (obj, value) => { obj.network = value; } }, metadata: _metadata }, _network_initializers, _network_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        serviceType = __runInitializers(this, _serviceType_initializers, void 0);
        identifier = (__runInitializers(this, _serviceType_extraInitializers), __runInitializers(this, _identifier_initializers, void 0));
        network = (__runInitializers(this, _identifier_extraInitializers), __runInitializers(this, _network_initializers, void 0));
        constructor() {
            __runInitializers(this, _network_extraInitializers);
        }
    };
})();
exports.ValidateRecipientDto = ValidateRecipientDto;
let PurchaseDto = (() => {
    let _serviceType_decorators;
    let _serviceType_initializers = [];
    let _serviceType_extraInitializers = [];
    let _recipient_decorators;
    let _recipient_initializers = [];
    let _recipient_extraInitializers = [];
    let _amountKobo_decorators;
    let _amountKobo_initializers = [];
    let _amountKobo_extraInitializers = [];
    let _network_decorators;
    let _network_initializers = [];
    let _network_extraInitializers = [];
    let _planId_decorators;
    let _planId_initializers = [];
    let _planId_extraInitializers = [];
    let _pin_decorators;
    let _pin_initializers = [];
    let _pin_extraInitializers = [];
    return class PurchaseDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _serviceType_decorators = [(0, class_validator_1.IsIn)(['airtime', 'data', 'cable', 'electricity', 'education'])];
            _recipient_decorators = [(0, class_validator_1.IsString)(), (0, class_validator_1.IsNotEmpty)()];
            _amountKobo_decorators = [(0, class_validator_1.IsInt)(), (0, class_validator_1.Min)(5000, { message: 'Minimum purchase is ₦50' })];
            _network_decorators = [(0, class_validator_1.IsOptional)(), (0, class_validator_1.IsString)()];
            _planId_decorators = [(0, class_validator_1.IsOptional)(), (0, class_validator_1.IsString)()];
            _pin_decorators = [(0, class_validator_1.IsString)(), (0, class_validator_1.Length)(6, 6, { message: 'PIN must be 6 digits' }), (0, class_validator_1.Matches)(/^\d{6}$/)];
            __esDecorate(null, null, _serviceType_decorators, { kind: "field", name: "serviceType", static: false, private: false, access: { has: obj => "serviceType" in obj, get: obj => obj.serviceType, set: (obj, value) => { obj.serviceType = value; } }, metadata: _metadata }, _serviceType_initializers, _serviceType_extraInitializers);
            __esDecorate(null, null, _recipient_decorators, { kind: "field", name: "recipient", static: false, private: false, access: { has: obj => "recipient" in obj, get: obj => obj.recipient, set: (obj, value) => { obj.recipient = value; } }, metadata: _metadata }, _recipient_initializers, _recipient_extraInitializers);
            __esDecorate(null, null, _amountKobo_decorators, { kind: "field", name: "amountKobo", static: false, private: false, access: { has: obj => "amountKobo" in obj, get: obj => obj.amountKobo, set: (obj, value) => { obj.amountKobo = value; } }, metadata: _metadata }, _amountKobo_initializers, _amountKobo_extraInitializers);
            __esDecorate(null, null, _network_decorators, { kind: "field", name: "network", static: false, private: false, access: { has: obj => "network" in obj, get: obj => obj.network, set: (obj, value) => { obj.network = value; } }, metadata: _metadata }, _network_initializers, _network_extraInitializers);
            __esDecorate(null, null, _planId_decorators, { kind: "field", name: "planId", static: false, private: false, access: { has: obj => "planId" in obj, get: obj => obj.planId, set: (obj, value) => { obj.planId = value; } }, metadata: _metadata }, _planId_initializers, _planId_extraInitializers);
            __esDecorate(null, null, _pin_decorators, { kind: "field", name: "pin", static: false, private: false, access: { has: obj => "pin" in obj, get: obj => obj.pin, set: (obj, value) => { obj.pin = value; } }, metadata: _metadata }, _pin_initializers, _pin_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        serviceType = __runInitializers(this, _serviceType_initializers, void 0);
        recipient = (__runInitializers(this, _serviceType_extraInitializers), __runInitializers(this, _recipient_initializers, void 0));
        amountKobo = (__runInitializers(this, _recipient_extraInitializers), __runInitializers(this, _amountKobo_initializers, void 0));
        network = (__runInitializers(this, _amountKobo_extraInitializers), __runInitializers(this, _network_initializers, void 0));
        planId = (__runInitializers(this, _network_extraInitializers), __runInitializers(this, _planId_initializers, void 0));
        pin = (__runInitializers(this, _planId_extraInitializers), __runInitializers(this, _pin_initializers, void 0));
        constructor() {
            __runInitializers(this, _pin_extraInitializers);
        }
    };
})();
exports.PurchaseDto = PurchaseDto;
//# sourceMappingURL=purchase.dto.js.map