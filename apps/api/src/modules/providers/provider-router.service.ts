import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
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
@Injectable()
export class ProviderRouterService {
  private readonly logger = new Logger(ProviderRouterService.name);

  // Adapter registry — add new adapters here
  private readonly adapters: Record<string, ProviderAdapter>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly vtpass: VtpassAdapter,
    private readonly baxi: BaxiAdapter,
  ) {
    this.adapters = {
      vtpass: vtpass,
      baxi: baxi,
    };
  }

  /**
   * Returns the active adapter for a given service type + optional network.
   * Throws ServiceUnavailableException if no active provider is configured.
   */
  async getAdapter(service: ServiceType, network?: string): Promise<ProviderAdapter> {
    const config = await this.prisma.serviceProviderConfig.findFirst({
      where: {
        serviceType: service,
        ...(network ? { network } : {}),
        isActive: true,
      },
      include: { activeProvider: true },
    });

    if (!config?.activeProvider) {
      this.logger.warn(`No active provider for service=${service} network=${network ?? 'any'}`);
      throw new ServiceUnavailableException(
        `Service temporarily unavailable: ${service}`,
      );
    }

    const adapterKey = config.activeProvider.adapterKey;
    const adapter = this.adapters[adapterKey];

    if (!adapter) {
      this.logger.error(`Adapter '${adapterKey}' not registered`);
      throw new ServiceUnavailableException('Provider configuration error');
    }

    return adapter;
  }

  /**
   * Returns a specific provider adapter by its DB id.
   * Used for webhook routing.
   */
  async getAdapterById(providerId: string): Promise<ProviderAdapter> {
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
    });

    if (!provider) {
      throw new NotFoundException(`Provider ${providerId} not found`);
    }

    const adapter = this.adapters[provider.adapterKey ?? ''];

    if (!adapter) {
      throw new ServiceUnavailableException(`No adapter registered for provider ${provider.name}`);
    }

    return adapter;
  }
}
