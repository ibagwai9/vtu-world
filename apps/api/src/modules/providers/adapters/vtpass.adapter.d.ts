import { ConfigService } from '@nestjs/config';
import type { ProviderAdapter, ServiceType, ValidationResult, Plan, PurchasePayload, ProviderPurchaseResult, WebhookResult } from '../provider.interface';
/**
 * VtpassAdapter
 *
 * Concrete implementation of ProviderAdapter for VTpass API.
 * Maps VTpass-specific responses to the normalized interface.
 *
 * Docs: https://vtpass.com/documentation/
 */
export declare class VtpassAdapter implements ProviderAdapter {
    private readonly config;
    readonly name = "vtpass";
    private readonly client;
    private readonly logger;
    constructor(config: ConfigService);
    validateRecipient(_service: ServiceType, identifier: string, network?: string): Promise<ValidationResult>;
    getPlans(service: ServiceType, network?: string): Promise<Plan[]>;
    purchase(payload: PurchasePayload, idempotencyKey: string): Promise<ProviderPurchaseResult>;
    handleWebhook(rawPayload: unknown, _signature?: string): Promise<WebhookResult>;
    private mapServiceId;
}
//# sourceMappingURL=vtpass.adapter.d.ts.map