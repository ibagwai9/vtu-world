export type NotificationType = 'info' | 'success' | 'warning' | 'error';
export declare class CreateNotificationDto {
    title: string;
    body: string;
    type: NotificationType;
    metadata?: Record<string, unknown>;
}
//# sourceMappingURL=create-notification.dto.d.ts.map