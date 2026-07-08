import { NotificationsService } from './notifications.service';
export declare class NotificationsController {
    private readonly notifications;
    constructor(notifications: NotificationsService);
    findMany(user: {
        sub: string;
    }, cursor?: string, limit?: number): Promise<{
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
    markRead(user: {
        sub: string;
    }, id: string): Promise<void>;
    markAllRead(user: {
        sub: string;
    }): Promise<void>;
}
//# sourceMappingURL=notifications.controller.d.ts.map