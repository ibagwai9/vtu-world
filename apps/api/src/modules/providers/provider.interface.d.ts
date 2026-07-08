/**
 * Provider Adapter Interface
 *
 * Every concrete VTU provider adapter MUST implement this interface.
 * No controller or service may import a concrete adapter directly —
 * always go through ProviderRouterService.
 *
 * See: agents/backend-dev-expert.md §1 — Provider Abstraction Layer
 */
export type ServiceType = 'airtime' | 'data' | 'cable' | 'electricity' | 'education';
export interface ValidationResult {
    valid: boolean;
    meta?: {
        name?: string;
        address?: string;
        customerNumber?: string;
        [key: string]: unknown;
    };
}
export interface Plan {
    id: string;
    name: string;
    description?: string;
    priceKobo: number;
    validity?: string;
    externalId: string;
}
export interface PurchasePayload {
    serviceType: ServiceType;
    /** Network/disco/cable provider: 'mtn', 'glo', 'dstv', 'ekedc', etc. */
    network?: string;
    /** Phone number, meter number, smart card number, etc. */
    recipient: string;
    amountKobo: number;
    planId?: string;
}
export type ProviderStatus = 'pending' | 'success' | 'failed';
export interface ProviderPurchaseResult {
    /** Provider's own transaction/reference ID */
    providerReference: string;
    status: ProviderStatus;
    message?: string;
    /** Any extra provider-specific data — stored in transaction metadata */
    rawResponse?: unknown;
}
export interface WebhookResult {
    transactionId?: string;
    providerReference: string;
    status: ProviderStatus;
    message?: string;
}
/**
 * ProviderAdapter — the interface every provider must satisfy.
 */
export interface ProviderAdapter {
    readonly name: string;
    /**
     * Validate a recipient before purchase (e.g., phone number, meter number).
     * Returns { valid: true, meta: { name: 'John Doe' } } or { valid: false }.
     */
    validateRecipient(service: ServiceType, identifier: string, network?: string): Promise<ValidationResult>;
    /**
     * Fetch available plans for a service type + network.
     * May return [] if the service is amount-based (e.g., plain airtime).
     */
    getPlans(service: ServiceType, network?: string): Promise<Plan[]>;
    /**
     * Initiate a purchase.
     * idempotencyKey MUST be passed to the provider to prevent duplicate charges.
     * Status may be 'pending' if provider response is async — confirmed via webhook.
     */
    purchase(payload: PurchasePayload, idempotencyKey: string): Promise<ProviderPurchaseResult>;
    /**
     * Normalize an inbound provider webhook payload.
     * Each adapter knows its own webhook shape.
     */
    handleWebhook(rawPayload: unknown, signature?: string): Promise<WebhookResult>;
}
//# sourceMappingURL=provider.interface.d.ts.map