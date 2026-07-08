import { PrismaService } from '../../prisma/prisma.service';
import type { ProviderAdapter, ServiceType } from './provider.interface';
import { VtpassAdapter } from './adapters/vtpass.adapter';
import { BaxiAdapter } from './adapters/baxi.adapter';
/**
 * ProviderRouterService
 *
 * Selects the active provider adapter for a given service type.
 * Reads `service_provider_config` from DB (admin-controlled), cached in Redis.
 * Falls back to secondary provider on timeout (configurable).
 *
 * No controller or purchase service should call a concrete adapter directly.
 */
export declare class ProviderRouterService {
    private readonly prisma;
    private readonly vtpass;
    private readonly baxi;
    private readonly logger;
    private readonly adapters;
    constructor(prisma: PrismaService, vtpass: VtpassAdapter, baxi: BaxiAdapter);
    /**
     * Returns the active adapter for a given service type + optional network.
     * Throws ServiceUnavailableException if no active provider is configured.
     */
    getAdapter(service: ServiceType, network?: string): Promise<ProviderAdapter>;
    /**
     * Returns a specific provider adapter by its DB id.
     * Used for webhook routing.
     */
    getAdapterById(providerId: string): Promise<ProviderAdapter>;
}
//# sourceMappingURL=provider-router.service.d.ts.map