import { PrismaService } from '../../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
interface CreateNotificationInput {
    title: string;
    body: string;
    type?: 'info' | 'success' | 'warning' | 'error';
    metadata?: Record<string, unknown>;
}
export declare class NotificationsService {
    private readonly prisma;
    private readonly events;
    constructor(prisma: PrismaService, events: EventEmitter2);
    createNotification(userId: string, input: CreateNotificationInput): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        metadata: import("@prisma/client/runtime/library").JsonValue | null;
        type: string;
        title: string;
        body: string;
        read: boolean;
        readAt: Date | null;
    }>;
    findMany(userId: string, cursor?: string, limit?: number): Promise<{
        items: {
            id: string;
            title: string;
            body: string;
            type: string;
            read: boolean;
            createdAt: string;
        }[];
        nextCursor: string | null;
    }>;
    markRead(userId: string, notificationId: string): Promise<void>;
    markAllRead(userId: string): Promise<void>;
    getUnreadCount(userId: string): Promise<number>;
}
export {};
//# sourceMappingURL=notifications.service.d.ts.map