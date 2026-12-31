import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  ConnectedSocket,
  MessageBody,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Logger, UseGuards } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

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
const wsOrigins = (process.env.WS_CORS_ORIGIN ?? process.env.CORS_ORIGINS ?? 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

@WebSocketGateway({
  cors: {
    origin: wsOrigins,
    credentials: true,
  },
  namespace: '/realtime',
})
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(private readonly jwt: JwtService) {}

  afterInit(): void {
    this.logger.log('WebSocket gateway initialized');
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token =
        (client.handshake.auth as { token?: string }).token ??
        (client.handshake.headers.authorization ?? '').replace('Bearer ', '');

      if (!token) throw new WsException('Missing authentication token');

      const payload = this.jwt.verify<{ sub: string }>(token);
      const userId = payload.sub;

      // Store userId on socket for later use
      (client.data as { userId: string }).userId = userId;

      // Join private room — all user-specific events emitted to this room
      await client.join(`user_${userId}`);

      this.logger.debug(`Client connected: userId=${userId} socketId=${client.id}`);
    } catch {
      this.logger.warn(`Unauthorized connection attempt: ${client.id}`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    const userId = (client.data as { userId?: string }).userId;
    this.logger.debug(`Client disconnected: userId=${userId ?? 'unknown'} socketId=${client.id}`);
  }

  // ── Event handlers (triggered by NestJS EventEmitter) ──────────────────

  @OnEvent('wallet.balance.updated')
  emitWalletUpdate(payload: { userId: string; balanceKobo: number }): void {
    this.server.to(`user_${payload.userId}`).emit('wallet:balance', {
      balanceKobo: payload.balanceKobo,
    });
  }

  @OnEvent('transaction.status.updated')
  emitTransactionStatus(payload: {
    userId: string;
    transactionId: string;
    status: string;
  }): void {
    this.server.to(`user_${payload.userId}`).emit('transaction:status', {
      transactionId: payload.transactionId,
      status: payload.status,
    });
  }

  @OnEvent('notification.created')
  emitNotification(payload: { userId: string; notificationId: string }): void {
    this.server.to(`user_${payload.userId}`).emit('notification:new', {
      notificationId: payload.notificationId,
    });
  }

  @OnEvent('theme.activated')
  emitThemeUpdate(payload: { themeVersionId: string }): void {
    // Broadcast to ALL connected clients — theme change affects everyone
    this.server.emit('theme:updated', { themeVersionId: payload.themeVersionId });
  }
}
