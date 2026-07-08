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
exports.RealtimeGateway = void 0;
const websockets_1 = require("@nestjs/websockets");
const common_1 = require("@nestjs/common");
const event_emitter_1 = require("@nestjs/event-emitter");
/**
 * RealtimeGateway
 *
 * Socket.IO gateway for real-time updates.
 *
 * Events emitted to clients:
 *  - wallet:balance     — user's wallet changed
 *  - transaction:status — a transaction reached a terminal state
 *  - notification:new   — a new notification was created
 *  - theme:updated      — admin activated a new theme (global broadcast)
 *
 * Security: JWT in handshake auth, users join private rooms.
 * Never emit sensitive full data — emit a signal, client re-fetches via API.
 */
let RealtimeGateway = (() => {
    let _classDecorators = [(0, websockets_1.WebSocketGateway)({
            cors: {
                origin: process.env.WS_CORS_ORIGIN ?? 'http://localhost:3000',
                credentials: true,
            },
            namespace: '/realtime',
        })];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _server_decorators;
    let _server_initializers = [];
    let _server_extraInitializers = [];
    let _emitWalletUpdate_decorators;
    let _emitTransactionStatus_decorators;
    let _emitNotification_decorators;
    let _emitThemeUpdate_decorators;
    var RealtimeGateway = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _server_decorators = [(0, websockets_1.WebSocketServer)()];
            _emitWalletUpdate_decorators = [(0, event_emitter_1.OnEvent)('wallet.balance.updated')];
            _emitTransactionStatus_decorators = [(0, event_emitter_1.OnEvent)('transaction.status.updated')];
            _emitNotification_decorators = [(0, event_emitter_1.OnEvent)('notification.created')];
            _emitThemeUpdate_decorators = [(0, event_emitter_1.OnEvent)('theme.activated')];
            __esDecorate(this, null, _emitWalletUpdate_decorators, { kind: "method", name: "emitWalletUpdate", static: false, private: false, access: { has: obj => "emitWalletUpdate" in obj, get: obj => obj.emitWalletUpdate }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _emitTransactionStatus_decorators, { kind: "method", name: "emitTransactionStatus", static: false, private: false, access: { has: obj => "emitTransactionStatus" in obj, get: obj => obj.emitTransactionStatus }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _emitNotification_decorators, { kind: "method", name: "emitNotification", static: false, private: false, access: { has: obj => "emitNotification" in obj, get: obj => obj.emitNotification }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _emitThemeUpdate_decorators, { kind: "method", name: "emitThemeUpdate", static: false, private: false, access: { has: obj => "emitThemeUpdate" in obj, get: obj => obj.emitThemeUpdate }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, null, _server_decorators, { kind: "field", name: "server", static: false, private: false, access: { has: obj => "server" in obj, get: obj => obj.server, set: (obj, value) => { obj.server = value; } }, metadata: _metadata }, _server_initializers, _server_extraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            RealtimeGateway = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        jwt = __runInitializers(this, _instanceExtraInitializers);
        server = __runInitializers(this, _server_initializers, void 0);
        logger = (__runInitializers(this, _server_extraInitializers), new common_1.Logger(RealtimeGateway.name));
        constructor(jwt) {
            this.jwt = jwt;
        }
        afterInit() {
            this.logger.log('WebSocket gateway initialized');
        }
        async handleConnection(client) {
            try {
                const token = client.handshake.auth.token ??
                    (client.handshake.headers.authorization ?? '').replace('Bearer ', '');
                if (!token)
                    throw new websockets_1.WsException('Missing authentication token');
                const payload = this.jwt.verify(token);
                const userId = payload.sub;
                // Store userId on socket for later use
                client.data.userId = userId;
                // Join private room — all user-specific events emitted to this room
                await client.join(`user_${userId}`);
                this.logger.debug(`Client connected: userId=${userId} socketId=${client.id}`);
            }
            catch {
                this.logger.warn(`Unauthorized connection attempt: ${client.id}`);
                client.disconnect(true);
            }
        }
        handleDisconnect(client) {
            const userId = client.data.userId;
            this.logger.debug(`Client disconnected: userId=${userId ?? 'unknown'} socketId=${client.id}`);
        }
        // ── Event handlers (triggered by NestJS EventEmitter) ──────────────────
        emitWalletUpdate(payload) {
            this.server.to(`user_${payload.userId}`).emit('wallet:balance', {
                balanceKobo: payload.balanceKobo,
            });
        }
        emitTransactionStatus(payload) {
            this.server.to(`user_${payload.userId}`).emit('transaction:status', {
                transactionId: payload.transactionId,
                status: payload.status,
            });
        }
        emitNotification(payload) {
            this.server.to(`user_${payload.userId}`).emit('notification:new', {
                notificationId: payload.notificationId,
            });
        }
        emitThemeUpdate(payload) {
            // Broadcast to ALL connected clients — theme change affects everyone
            this.server.emit('theme:updated', { themeVersionId: payload.themeVersionId });
        }
    };
    return RealtimeGateway = _classThis;
})();
exports.RealtimeGateway = RealtimeGateway;
//# sourceMappingURL=realtime.gateway.js.map