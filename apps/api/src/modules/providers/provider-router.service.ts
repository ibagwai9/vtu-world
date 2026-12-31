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
import { AdexDataPlugAdapter } from './adapters/adex-dataplug.adapter';
import { MySubWalletAdapter } from './adapters/mysubwallet.adapter';
import { SmePlugAdapter } from './adapters/smeplug.adapter';

/**
 * ProviderRouterService
 *
 * Selects the active provider adapter for a given service type.
 * Reads `service_provider_config` from DB (admin-controlled).
 *
 * To add a new provider:
 *   1. Create a new adapter in ./adapters/ implementing ProviderAdapter.
 *   2. Add it to ProvidersModule providers + exports.
 *   3. Inject it in this constructor and add to this.adapters.
 *   4. Seed/create its row in the `providers` table with matching `adapterKey`.
 *
 * No controller or purchase service should call a concrete adapter directly.
 */
@Injectable()
export class ProviderRouterService {
  private readonly logger = new Logger(ProviderRouterService.name);

  /** Adapter registry keyed by Provider.adapterKey value in DB */
  private readonly adapters: Record<string, ProviderAdapter>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly vtpass: VtpassAdapter,
    private readonly baxi: BaxiAdapter,
    private readonly adexDataPlug: AdexDataPlugAdapter,
    private readonly mySubWallet: MySubWalletAdapter,
    private readonly smePlug: SmePlugAdapter,
  ) {
    this.adapters = {
      vtpass: vtpass,
      baxi: baxi,
      adex_dataplug: adexDataPlug,
      mysubwallet: mySubWallet,
      smeplug: smePlug,
    };
  }

  /**
   * Returns the active adapter for a given service type + optional network.
   * Throws ServiceUnavailableException if no active provider is configured.
   */
  async getAdapter(service: ServiceType, network?: string): Promise<ProviderAdapter> {
    // Env-only data provider switch: DATA_PROVIDER=smeplug overrides the
    // database routing for DATA. Leave it unset to use the admin setting.
    if (service === 'data') {
      const envKey = process.env.DATA_PROVIDER?.trim().toLowerCase();
      if (envKey) {
        const envAdapter = this.adapters[envKey];
        if (envAdapter) return envAdapter;
        this.logger.warn(
          `DATA_PROVIDER='${envKey}' is not a registered adapter; using database routing`,
        );
      }
    }

    // Try exact match (service + network) first, then fall back to service-only
    const config =
      (network
        ? await this.prisma.serviceProviderConfig.findFirst({
            where: {
              serviceType: service.toUpperCase() as import('@prisma/client').ServiceType,
              network,
              isActive: true,
            },
            include: { activeProvider: true },
          })
        : null) ??
      (await this.prisma.serviceProviderConfig.findFirst({
        where: {
          serviceType: service.toUpperCase() as import('@prisma/client').ServiceType,
          network: null,
          isActive: true,
        },
        include: { activeProvider: true },
      }));

    if (!config?.activeProvider) {
      this.logger.warn(`No active provider for service=${service} network=${network ?? 'any'}`);
      throw new ServiceUnavailableException(
        `Service temporarily unavailable: ${service}`,
      );
    }

    const adapterKey = config.activeProvider.adapterKey;
    const adapter = this.adapters[adapterKey];

    if (!adapter) {
      this.logger.error(`Adapter '${adapterKey}' not registered in ProviderRouterService`);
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

  /**
   * Returns the list of registered adapter keys.
   * Useful for admin validation of provider creation.
   */
  getRegisteredAdapterKeys(): string[] {
    return Object.keys(this.adapters);
  }
}
