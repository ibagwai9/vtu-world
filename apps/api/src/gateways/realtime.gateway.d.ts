import { OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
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
export declare class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
    private readonly jwt;
    server: Server;
    private readonly logger;
    constructor(jwt: JwtService);
    afterInit(): void;
    handleConnection(client: Socket): Promise<void>;
    handleDisconnect(client: Socket): void;
    emitWalletUpdate(payload: {
        userId: string;
        balanceKobo: number;
    }): void;
    emitTransactionStatus(payload: {
        userId: string;
        transactionId: string;
        status: string;
    }): void;
    emitNotification(payload: {
        userId: string;
        notificationId: string;
    }): void;
    emitThemeUpdate(payload: {
        themeVersionId: string;
    }): void;
}
//# sourceMappingURL=realtime.gateway.d.ts.map