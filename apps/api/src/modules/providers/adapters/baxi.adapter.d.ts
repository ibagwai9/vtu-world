import { ConfigService } from '@nestjs/config';
import type { ProviderAdapter, ServiceType, ValidationResult, Plan, PurchasePayload, ProviderPurchaseResult, WebhookResult } from '../provider.interface';
/**
 * BaxiAdapter
 *
 * Concrete implementation of ProviderAdapter for Baxi (BaxiBox) API.
 * Docs: https://baxi.co
 */
export declare class BaxiAdapter implements ProviderAdapter {
    private readonly config;
    readonly name = "baxi";
    private readonly client;
    private readonly logger;
    constructor(config: ConfigService);
    validateRecipient(_service: ServiceType, identifier: string, _network?: string): Promise<ValidationResult>;
    getPlans(service: ServiceType, network?: string): Promise<Plan[]>;
    purchase(payload: PurchasePayload, idempotencyKey: string): Promise<ProviderPurchaseResult>;
    handleWebhook(rawPayload: unknown, _signature?: string): Promise<WebhookResult>;
}
//# sourceMappingURL=baxi.adapter.d.ts.map