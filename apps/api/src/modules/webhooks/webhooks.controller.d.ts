import { RawBodyRequest } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProviderRouterService } from '../providers/provider-router.service';
import type { Request } from 'express';
export declare class WebhooksController {
    private readonly prisma;
    private readonly providerRouter;
    private readonly logger;
    constructor(prisma: PrismaService, providerRouter: ProviderRouterService);
    /** Inbound async callbacks from VTU providers */
    handleProviderWebhook(providerId: string, req: RawBodyRequest<Request>): Promise<{
        received: boolean;
    }>;
}
//# sourceMappingURL=webhooks.controller.d.ts.map