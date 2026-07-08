import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import type {
  ProviderAdapter,
  ServiceType,
  ValidationResult,
  Plan,
  PurchasePayload,
  ProviderPurchaseResult,
  ProviderBalanceResult,
  ProviderTestResult,
  WebhookResult,
} from '../provider.interface';

/**
 * AdexDataPlugAdapter
 *
 * Provider adapter for https://adexdataplug.com.ng
 * Auth: Authorization: Token <api_key>
 *
 * Supported services:
 *   data        — SME / Gifting / Corporate Gifting bundles for MTN/GLO/Airtel/9Mobile
 *   electricity — Prepaid/Postpaid bills for IKEDC, EKEDC, PHED, JED, AEDC, etc.
 *
 * Network → numeric ID map (data API):
 *   MTN=1  AIRTEL=2  GLO=3  9MOBILE=4
 *
 * Disco → numeric ID map (electricity API):
 *   IKEDC=1  EKEDC=2  PHED=4/5  JED=6  (full map below)
 *
 * Data plan categories are surfaced via the `metadata.planType` field on each Plan.
 * When purchasing, pass planType in PurchasePayload.metadata to route correctly.
 */
@Injectable()
export class AdexDataPlugAdapter implements ProviderAdapter {
  readonly name = 'adex_dataplug';

  private readonly client: AxiosInstance;
  private readonly logger = new Logger(AdexDataPlugAdapter.name);

  // ── Network map for data API ──────────────────────────────────────────────

  private static readonly NETWORK_ID: Record<string, number> = {
    mtn: 1,
    airtel: 2,
    glo: 3,
    '9mobile': 4,
    etisalat: 4,
  };

  // ── Disco map for electricity API ─────────────────────────────────────────
  //
  // REMOVED — disco IDs are no longer hardcoded here.
  //
  // Flow:
  //   1. Admin creates an ElectricityDisco row (code='IKEDC', name='Ikeja Electric')
  //   2. Admin creates a Product for that disco with externalCode='1'
  //      (the numeric ID AdexDataPlug uses for IKEDC)
  //   3. At purchase time PurchaseService looks up the Product and passes
  //      payload.metadata.discoExternalCode = product.externalCode
  //   4. This adapter reads discoExternalCode from payload.metadata — no map needed.
  //
  // To add a new DISCO: create the ElectricityDisco row + Product in admin UI. Done.

  constructor(private readonly config: ConfigService) {
    const baseUrl = config.get<string>('ADEX_BASE_URL', 'https://adexdataplug.com.ng/api');
    const apiToken = config.get<string>('ADEX_API_TOKEN', '');

    this.client = axios.create({
      baseURL: baseUrl,
      headers: {
        Authorization: `Token ${apiToken}`,
        'Content-Type': 'application/json',
      },
      timeout: 30_000,
    });
  }

  // ── validateRecipient ─────────────────────────────────────────────────────

  async validateRecipient(
    service: ServiceType,
    identifier: string,
    _network?: string,
  ): Promise<ValidationResult> {
    if (service === 'data' || service === 'airtime') {
      // Nigerian mobile: 11 digits starting with 0 + valid prefixes
      const valid = /^0[7-9][01]\d{8}$/.test(identifier);
      return { valid };
    }

    if (service === 'electricity') {
      // Basic meter number format check (6–13 digits)
      const valid = /^\d{6,13}$/.test(identifier);
      return { valid };
    }

    return { valid: true };
  }

  // ── getPlans ──────────────────────────────────────────────────────────────

  async getPlans(service: ServiceType, network?: string): Promise<Plan[]> {
    if (service === 'data') {
      return this.getDataPlans(network);
    }
    if (service === 'electricity') {
      return this.getElectricityDiscos();
    }
    return [];
  }

  /**
   * Fetch data plans from /data-plans/
   * Groups them by plan_type (SME / GIFTING / COOPERATE GIFTING).
   * Each returned Plan includes planType + networkId in its metadata.
   */
  private async getDataPlans(network?: string): Promise<Plan[]> {
    try {
      const networkId = network
        ? AdexDataPlugAdapter.NETWORK_ID[network.toLowerCase()]
        : undefined;

      const res = await this.client.get<
        Array<{
          id: number;
          network: number;         // numeric network ID
          type: string;            // 'SME'|'GIFTING'|'COOPERATE GIFTING' etc.
          month_validate: string;  // validity period: '1 MONTH', '1 WEEK'
          data: string;            // size label: '500MB', '1GB'
          plan_network: number;
          plan_type: string;
          price: string;           // Naira string e.g. "500.00"
        }>
      >('/data-plans/');

      return (res.data ?? [])
        .filter((p) => !networkId || p.network === networkId)
        .map((p) => ({
          id: String(p.id),
          name: `${p.data} — ${this.normalizePlanType(p.type)} (${p.month_validate})`,
          description: p.type,
          externalId: String(p.id),
          priceKobo: Math.round(parseFloat(p.price) * 100),
          validity: p.month_validate,
          // metadata carries planType + dataSize for the purchase payload
          metadata: {
            planType: this.normalizePlanType(p.type),
            dataSize: p.data,
            networkId: p.network,
          },
        }));
    } catch (err) {
      this.logger.error('Adexdataplug getDataPlans error', err);
      return [];
    }
  }

  /**
   * Electricity DISCOs are now stored in the ElectricityDisco DB table.
   * The adapter does not maintain a hardcoded list — return empty so the
   * purchase flow reads from `electricity_discos` directly.
   *
   * Admin adds a new DISCO row + Product row with externalCode = provider's disco ID.
   * No code change, no migration, no redeployment needed.
   */
  private getElectricityDiscos(): Plan[] {
    return [];
  }

  // ── purchase ──────────────────────────────────────────────────────────────

  async purchase(
    payload: PurchasePayload,
    idempotencyKey: string,
  ): Promise<ProviderPurchaseResult> {
    if (payload.serviceType === 'data') {
      return this.purchaseData(payload, idempotencyKey);
    }
    if (payload.serviceType === 'electricity') {
      return this.purchaseElectricity(payload, idempotencyKey);
    }

    return {
      providerReference: idempotencyKey,
      status: 'failed',
      message: `Adexdataplug does not support ${payload.serviceType}`,
    };
  }

  private async purchaseData(
    payload: PurchasePayload,
    idempotencyKey: string,
  ): Promise<ProviderPurchaseResult> {
    const networkId = payload.network
      ? AdexDataPlugAdapter.NETWORK_ID[payload.network.toLowerCase()]
      : undefined;

    if (!networkId) {
      return { providerReference: idempotencyKey, status: 'failed', message: `Unknown network: ${payload.network ?? 'none'}` };
    }

    if (!payload.planId) {
      return { providerReference: idempotencyKey, status: 'failed', message: 'planId is required for data purchase' };
    }

    try {
      const res = await this.client.post<{
        network?: string;
        'request-id'?: string;
        amount?: string;
        dataplan?: string;
        status?: string;
        message?: string;
        phone_number?: string;
        oldbal?: string | number;
        newbal?: string | number;
        plan_type?: string;
        wallet_vending?: string;
      }>('/data/', {
        network: networkId,
        phone: payload.recipient,
        data_plan: parseInt(payload.planId, 10),
        bypass: false,
        'request-id': idempotencyKey,
      });

      const body = res.data;
      return {
        providerReference: body['request-id'] ?? idempotencyKey,
        status: body.status === 'success' ? 'success' : 'failed',
        message: body.message,
        rawResponse: body,
      };
    } catch (err) {
      this.logger.error('Adexdataplug purchaseData error', err);
      return { providerReference: idempotencyKey, status: 'failed', message: 'Provider request failed' };
    }
  }

  private async purchaseElectricity(
    payload: PurchasePayload,
    idempotencyKey: string,
  ): Promise<ProviderPurchaseResult> {
    // discoExternalCode is the provider's numeric disco ID stored in Product.externalCode.
    // PurchaseService must pass it via payload.metadata.discoExternalCode.
    const discoExternalCode = payload.metadata?.['discoExternalCode'] as string | undefined;
    const discoId = discoExternalCode ? parseInt(discoExternalCode, 10) : undefined;

    if (!discoId || isNaN(discoId)) {
      return {
        providerReference: idempotencyKey,
        status: 'failed',
        message: 'Missing or invalid discoExternalCode in purchase metadata. Set Product.externalCode to the AdexDataPlug disco numeric ID.',
      };
    }

    // meterType: 'prepaid' | 'postpaid' — passed in planId for electricity purchases
    const meterType = payload.planId ?? 'prepaid';
    const amountNaira = payload.amountKobo / 100;

    try {
      const res = await this.client.post<{
        disco_name?: string;
        'request-id'?: string;
        amount?: number;
        charges?: number;
        status?: string;
        message?: string;
        meter_number?: string;
        meter_type?: string;
        oldbal?: string | number;
        newbal?: string | number;
        token?: string;
        wallet_vending?: string;
      }>('/bill/', {
        disco: discoId,
        meter_type: meterType,
        meter_number: payload.recipient,
        amount: amountNaira,
        bypass: false,
        'request-id': idempotencyKey,
      });

      const body = res.data;
      return {
        providerReference: body['request-id'] ?? idempotencyKey,
        status: body.status === 'success' ? 'success' : 'failed',
        message: body.message,
        rawResponse: body,
      };
    } catch (err) {
      this.logger.error('Adexdataplug purchaseElectricity error', err);
      return { providerReference: idempotencyKey, status: 'failed', message: 'Provider request failed' };
    }
  }

  // ── handleWebhook ─────────────────────────────────────────────────────────

  /**
   * Adexdataplug purchases are synchronous — no async webhook documented.
   * This handler is here for forward compatibility.
   */
  async handleWebhook(rawPayload: unknown, _signature?: string): Promise<WebhookResult> {
    const p = rawPayload as {
      'request-id'?: string;
      status?: string;
      message?: string;
    };
    return {
      providerReference: p['request-id'] ?? '',
      status: p.status === 'success' ? 'success' : 'failed',
      message: p.message,
    };
  }

  // ── Balance check ─────────────────────────────────────────────────────────

  /**
   * Retrieve the provider wallet balance.
   * Adexdataplug returns balance in Naira — we convert to kobo.
   */
  async checkBalance(): Promise<ProviderBalanceResult> {
    const start = Date.now();
    const retrievedAt = new Date().toISOString();
    try {
      const res = await this.client.get<{
        status?: string;
        wallet_balance?: number | string;
        message?: string;
      }>('/balance/');

      const raw = Number(res.data.wallet_balance ?? 0);
      const balanceKobo = Math.round(raw * 100);

      return {
        balanceKobo,
        balanceDisplay: `₦${raw.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`,
        retrievedAt,
        rawResponse: res.data,
      };
    } catch (error) {
      this.logger.error('Adexdataplug checkBalance error', error);
      const latencyMs = Date.now() - start;
      throw Object.assign(new Error('Adexdataplug balance check failed'), { latencyMs });
    }
  }

  // ── Test connection ───────────────────────────────────────────────────────

  async testConnection(): Promise<ProviderTestResult> {
    const start = Date.now();
    try {
      await this.client.get('/balance/');
      return { reachable: true, latencyMs: Date.now() - start };
    } catch (error) {
      const latencyMs = Date.now() - start;
      const msg = error instanceof Error ? error.message : 'Connection failed';
      this.logger.warn(`AdexDataPlug testConnection failed: ${msg}`);
      return { reachable: false, latencyMs, message: msg };
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  /**
   * Normalize Adexdataplug plan type strings to our canonical category names.
   * API returns: 'SME', 'GIFTING', 'COOPERATE GIFTING', 'DIRECT GIFTING', etc.
   */
  private normalizePlanType(raw: string): string {
    const upper = raw.trim().toUpperCase();
    if (upper.includes('COOPERATE') || upper.includes('CORPORATE')) return 'Corporate Gifting';
    if (upper.includes('GIFTING')) return 'Gifting';
    if (upper === 'SME') return 'SME';
    return raw; // pass through unknown types as-is
  }
}
