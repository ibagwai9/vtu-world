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
  externalId: string; // provider-specific plan ID
  /**
   * Provider-specific extra data.
   * For data plans: { planType: 'SME'|'Gifting'|'Corporate Gifting', dataSize: '1GB', networkId: 1 }
   * For electricity discos: { discoId: 1, meterType: 'prepaid' }
   */
  metadata?: Record<string, unknown>;
}

export interface PurchasePayload {
  serviceType: ServiceType;
  /**
   * Network/disco/cable provider identifier:
   *   data/airtime: 'mtn' | 'glo' | 'airtel' | '9mobile'
   *   electricity:  'ikedc' | 'ekedc' | 'phed' | 'jed' | 'aedc' etc.
   *   cable:        'dstv' | 'gotv' | 'startimes'
   */
  network?: string;
  /** Phone number, meter number, smart card number, etc. */
  recipient: string;
  amountKobo: number;
  /**
   * For data: the numeric plan ID from the provider's plan list.
   * For electricity: the meter type ('prepaid' | 'postpaid').
   */
  planId?: string;
  /** Any extra payload context (e.g. planType for data, discoId for electricity) */
  metadata?: Record<string, unknown>;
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

/** Balance response returned from checkBalance() */
export interface ProviderBalanceResult {
  /** Wallet balance in kobo (provider's native unit converted) */
  balanceKobo: number;
  /** Human-readable balance string from the provider (e.g. "₦5,000.00") */
  balanceDisplay?: string;
  /** ISO timestamp of when the balance was retrieved */
  retrievedAt: string;
  /** Raw response from the provider API */
  rawResponse?: unknown;
}

/** Result returned from testConnection() */
export interface ProviderTestResult {
  reachable: boolean;
  /** Latency in milliseconds */
  latencyMs: number;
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
  validateRecipient(
    service: ServiceType,
    identifier: string,
    network?: string,
  ): Promise<ValidationResult>;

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
   * Check the current status of a purchase by the idempotency key (request-id)
   * that was sent to the provider. Read-only: never re-charges.
   * Optional — adapters without a status endpoint are reconciled by timeout.
   */
  requery?(reference: string): Promise<ProviderPurchaseResult>;

  /**
   * Normalize an inbound provider webhook payload.
   * Each adapter knows its own webhook shape.
   */
  handleWebhook(rawPayload: unknown, signature?: string): Promise<WebhookResult>;

  /**
   * Check the provider's wallet/account balance.
   * Returns balanceKobo for display in the admin panel.
   * Throws ServiceUnavailableException if the API is unreachable.
   */
  checkBalance(): Promise<ProviderBalanceResult>;

  /**
   * Ping the provider API to confirm connectivity.
   * Used by the admin test-connection endpoint.
   * Must not throw — captures errors and returns reachable=false.
   */
  testConnection(): Promise<ProviderTestResult>;
}
