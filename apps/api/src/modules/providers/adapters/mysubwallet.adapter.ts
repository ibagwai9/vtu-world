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
 * MySubWalletAdapter
 *
 * Provider adapter for https://mysubwallet.ng (successor to AdexDataPlug).
 * Auth: Authorization: Token <api_key>
 * Docs: https://docs.mysubwallet.ng
 *
 * Supported services:
 *   data        — SME / Gifting / Corporate Gifting bundles (MTN/Airtel/Glo/9mobile)
 *   airtime     — VTU top-ups
 *   electricity — Prepaid/Postpaid bills
 *
 * Data plans: GET /api/data-plan returns { status, plan: [...] }
 * Purchase:   POST /api/data with { network, phone, data_plan, bypass, request-id }
 */
@Injectable()
export class MySubWalletAdapter implements ProviderAdapter {
  readonly name = 'mysubwallet';

  private readonly client: AxiosInstance;
  private readonly logger = new Logger(MySubWalletAdapter.name);

  private static readonly NETWORK_ID: Record<string, number> = {
    mtn: 1,
    airtel: 2,
    glo: 3,
    '9mobile': 4,
    etisalat: 4,
  };

  private static readonly NETWORK_NAME: Record<string, string> = {
    MTN: 'mtn',
    AIRTEL: 'airtel',
    GLO: 'glo',
    '9MOBILE': '9mobile',
  };

  constructor(private readonly config: ConfigService) {
    const baseUrl = config.get<string>('MYSW_BASE_URL', 'https://api.mysubwallet.ng');
    const apiToken = config.get<string>('MYSW_API_TOKEN', '');

    this.client = axios.create({
      baseURL: baseUrl.replace(/\/$/, ''),
      headers: {
        Authorization: `Token ${apiToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      timeout: 30_000,
    });
  }

  async validateRecipient(
    service: ServiceType,
    identifier: string,
    _network?: string,
  ): Promise<ValidationResult> {
    if (service === 'data' || service === 'airtime') {
      const digits = identifier.replace(/\D/g, '');
      const valid = /^(0[7-9][01]\d{8}|234[7-9][01]\d{8})$/.test(digits);
      return { valid };
    }

    if (service === 'electricity') {
      const valid = /^\d{6,13}$/.test(identifier);
      return { valid };
    }

    return { valid: true };
  }

  async getPlans(service: ServiceType, network?: string): Promise<Plan[]> {
    if (service === 'data') {
      return this.getDataPlans(network);
    }
    return [];
  }

  private async getDataPlans(network?: string): Promise<Plan[]> {
    try {
      const res = await this.client.get<{
        status?: string;
        plan?: Array<{
          network: string;
          network_type: string;
          name: string;
          plan_id: string;
          amount: string;
        }>;
      }>('/api/data-plan');

      const plans = res.data?.plan ?? [];
      const wanted = network ? MySubWalletAdapter.NETWORK_ID[network.toLowerCase()] : undefined;

      return plans
        .filter((p) => {
          const networkId = MySubWalletAdapter.NETWORK_ID[
            (MySubWalletAdapter.NETWORK_NAME[p.network.toUpperCase()] ?? '').toLowerCase()
          ];
          return wanted ? networkId === wanted : true;
        })
        .map((p) => {
          const networkKey = MySubWalletAdapter.NETWORK_NAME[p.network.toUpperCase()] ?? p.network.toLowerCase();
          const dataSize = /([\d.]+\s*(?:TB|GB|MB|KB))/i.exec(p.name)?.[1] ?? undefined;
          const validity = /(\d+\s*(?:Hours?|Days?|Weeks?|Months?))/i.exec(p.name)?.[1] ?? undefined;

          return {
            id: String(p.plan_id),
            name: p.name,
            description: p.network_type,
            externalId: String(p.plan_id),
            priceKobo: Math.round(parseFloat(p.amount) * 100),
            ...(validity ? { validity } : {}),
            metadata: {
              planType: this.normalizePlanType(p.network_type),
              dataSize,
              networkId: MySubWalletAdapter.NETWORK_ID[networkKey],
            },
          };
        });
    } catch (err) {
      this.logger.error('MySubWallet getDataPlans error', err);
      return [];
    }
  }

  async purchase(
    payload: PurchasePayload,
    idempotencyKey: string,
  ): Promise<ProviderPurchaseResult> {
    if (payload.serviceType === 'data') {
      return this.purchaseData(payload, idempotencyKey);
    }
    if (payload.serviceType === 'airtime') {
      return this.purchaseAirtime(payload, idempotencyKey);
    }
    if (payload.serviceType === 'electricity') {
      return this.purchaseElectricity(payload, idempotencyKey);
    }

    return {
      providerReference: idempotencyKey,
      status: 'failed',
      message: `MySubWallet does not support ${payload.serviceType}`,
    };
  }

  private async purchaseData(
    payload: PurchasePayload,
    idempotencyKey: string,
  ): Promise<ProviderPurchaseResult> {
    const networkId = payload.network
      ? MySubWalletAdapter.NETWORK_ID[payload.network.toLowerCase()]
      : undefined;

    if (!networkId) {
      return {
        providerReference: idempotencyKey,
        status: 'failed',
        message: `Unknown network: ${payload.network ?? 'none'}`,
      };
    }

    if (!payload.planId) {
      return {
        providerReference: idempotencyKey,
        status: 'failed',
        message: 'planId is required for data purchase',
      };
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
        newbal?: string | number;
      }>('/api/data', {
        network: networkId,
        phone: this.normalizePhone(payload.recipient),
        data_plan: parseInt(payload.planId, 10),
        bypass: false,
        'request-id': idempotencyKey,
      });

      const body = res.data;
      return {
        providerReference: body['request-id'] ?? idempotencyKey,
        status: this.mapStatus(body.status),
        message: body.message,
        rawResponse: body,
      };
    } catch (err) {
      return this.fromPurchaseError(err, idempotencyKey, 'purchaseData');
    }
  }

  /**
   * Requery a purchase by the request-id we sent. Read-only; never re-charges.
   * Documented at https://docs.mysubwallet.ng/reference/requery
   */
  async requery(reference: string): Promise<ProviderPurchaseResult> {
    try {
      const res = await this.client.get<{
        status?: string;
        message?: string;
        data?: {
          'request-id'?: string;
          transaction_status?: string;
          message?: string;
        };
      }>(`/api/requery/${encodeURIComponent(reference)}`);

      const body = res.data ?? {};
      if (body.status === 'fail' || body.status === 'error') {
        return {
          providerReference: reference,
          status: 'failed',
          message: body.message ?? 'Transaction not found on provider',
          rawResponse: body,
        };
      }

      const data = body.data ?? {};
      return {
        providerReference: data['request-id'] ?? reference,
        status: this.mapStatus(data.transaction_status ?? body.status),
        message: data.message ?? body.message,
        rawResponse: body,
      };
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        return {
          providerReference: reference,
          status: 'failed',
          message: 'Transaction not found on provider',
          rawResponse: err.response.data,
        };
      }
      throw err;
    }
  }

  /**
   * A provider HTTP error means the order was rejected (failed).
   * A timeout or network error leaves the outcome unknown — report 'pending'
   * so the reconciler requeries instead of refunding a possibly delivered order.
   */
  private fromPurchaseError(
    err: unknown,
    idempotencyKey: string,
    action: string,
  ): ProviderPurchaseResult {
    if (axios.isAxiosError(err)) {
      if (err.response) {
        const providerMessage = (err.response.data as { message?: string } | undefined)?.message;
        this.logger.error(
          `MySubWallet ${action} failed (${err.response.status}): ${providerMessage ?? err.message}`,
        );
        return {
          providerReference: idempotencyKey,
          status: 'failed',
          message: providerMessage ?? 'Provider request failed',
          rawResponse: err.response.data,
        };
      }
      this.logger.warn(`MySubWallet ${action} network error: ${err.message}`);
      return {
        providerReference: idempotencyKey,
        status: 'pending',
        message: 'Provider did not respond in time; status will be checked',
      };
    }
    this.logger.error(`MySubWallet ${action} error`, err);
    return {
      providerReference: idempotencyKey,
      status: 'failed',
      message: 'Provider request failed',
    };
  }

  private async purchaseAirtime(
    payload: PurchasePayload,
    idempotencyKey: string,
  ): Promise<ProviderPurchaseResult> {
    const networkId = payload.network
      ? MySubWalletAdapter.NETWORK_ID[payload.network.toLowerCase()]
      : undefined;

    if (!networkId) {
      return {
        providerReference: idempotencyKey,
        status: 'failed',
        message: `Unknown network: ${payload.network ?? 'none'}`,
      };
    }

    try {
      const res = await this.client.post<{
        status?: string;
        message?: string;
        newbal?: string | number;
      }>('/api/topup', {
        network: networkId,
        phone: this.normalizePhone(payload.recipient),
        plan_type: 'VTU',
        amount: Math.round(payload.amountKobo / 100),
        bypass: false,
        'request-id': idempotencyKey,
      });

      return {
        providerReference: idempotencyKey,
        status: this.mapStatus(res.data.status),
        message: res.data.message,
        rawResponse: res.data,
      };
    } catch (err) {
      return this.fromPurchaseError(err, idempotencyKey, 'purchaseAirtime');
    }
  }

  private async purchaseElectricity(
    payload: PurchasePayload,
    idempotencyKey: string,
  ): Promise<ProviderPurchaseResult> {
    const discoExternalCode = payload.metadata?.['discoExternalCode'] as string | undefined;
    const discoId = discoExternalCode ? parseInt(discoExternalCode, 10) : undefined;

    if (!discoId || isNaN(discoId)) {
      return {
        providerReference: idempotencyKey,
        status: 'failed',
        message:
          'Missing or invalid discoExternalCode. Set Product.externalCode to the MySubWallet disco ID.',
      };
    }

    const meterType = payload.planId ?? 'prepaid';

    try {
      const res = await this.client.post<{
        status?: string;
        message?: string;
        token?: string;
        newbal?: string | number;
      }>('/api/bill', {
        disco: discoId,
        meter_type: meterType,
        meter_number: payload.recipient,
        amount: Math.round(payload.amountKobo / 100),
        bypass: false,
        'request-id': idempotencyKey,
      });

      return {
        providerReference: idempotencyKey,
        status: this.mapStatus(res.data.status),
        message: res.data.message,
        rawResponse: res.data,
      };
    } catch (err) {
      return this.fromPurchaseError(err, idempotencyKey, 'purchaseElectricity');
    }
  }

  async handleWebhook(rawPayload: unknown, _signature?: string): Promise<WebhookResult> {
    const p = rawPayload as {
      'request-id'?: string;
      status?: string;
      message?: string;
    };
    return {
      providerReference: p['request-id'] ?? '',
      status: this.mapStatus(p.status),
      message: p.message,
    };
  }

  async checkBalance(): Promise<ProviderBalanceResult> {
    const start = Date.now();
    const retrievedAt = new Date().toISOString();
    try {
      const res = await this.client.get<{
        status?: string;
        balance?: number | string;
        currency?: string;
      }>('/api/balance');

      const raw = Number(res.data.balance ?? 0);

      return {
        balanceKobo: Math.round(raw * 100),
        balanceDisplay: `₦${raw.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`,
        retrievedAt,
        rawResponse: res.data,
      };
    } catch (error) {
      this.logger.error('MySubWallet checkBalance error', error);
      const latencyMs = Date.now() - start;
      throw Object.assign(new Error('MySubWallet balance check failed'), { latencyMs });
    }
  }

  async testConnection(): Promise<ProviderTestResult> {
    const start = Date.now();
    try {
      await this.client.get('/api/balance');
      return { reachable: true, latencyMs: Date.now() - start };
    } catch (error) {
      const latencyMs = Date.now() - start;
      const msg = error instanceof Error ? error.message : 'Connection failed';
      this.logger.warn(`MySubWallet testConnection failed: ${msg}`);
      return { reachable: false, latencyMs, message: msg };
    }
  }

  private mapStatus(status?: string): 'pending' | 'success' | 'failed' {
    const value = (status ?? '').toLowerCase();
    if (value === 'success' || value === 'successful') return 'success';
    if (value === 'process' || value === 'pending' || value === 'processing') return 'pending';
    return 'failed';
  }

  /** MySubWallet expects an 11-digit local phone number, e.g. 07035384184. */
  private normalizePhone(raw: string): string {
    const digits = raw.replace(/\D/g, '');
    if (digits.startsWith('234') && digits.length === 13) return `0${digits.slice(3)}`;
    return digits;
  }

  private normalizePlanType(raw: string): string {
    const upper = raw.trim().toUpperCase();
    if (upper.includes('COOPERATE') || upper.includes('CORPORATE')) return 'Corporate Gifting';
    if (upper.includes('GIFTING')) return 'Gifting';
    if (upper === 'SME') return 'SME';
    return raw;
  }
}
