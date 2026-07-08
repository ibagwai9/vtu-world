import { WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { WalletsService } from '../modules/wallets/wallets.service';
import { ProviderRouterService } from '../modules/providers/provider-router.service';
import { NotificationsService } from '../modules/notifications/notifications.service';
interface PurchaseJobData {
    transactionId: string;
    userId: string;
    dto: {
        serviceType: string;
        recipient: string;
        amountKobo: number;
        network?: string;
        planId?: string;
    };
    idempotencyKey: string;
}
export declare class PurchaseProcessor extends WorkerHost {
    private readonly prisma;
    private readonly wallets;
    private readonly providerRouter;
    private readonly notifications;
    private readonly events;
    private readonly logger;
    constructor(prisma: PrismaService, wallets: WalletsService, providerRouter: ProviderRouterService, notifications: NotificationsService, events: EventEmitter2);
    process(job: Job<PurchaseJobData>): Promise<void>;
    private handleFailure;
    private appendEvent;
}
export {};
//# sourceMappingURL=purchase.processor.d.ts.map