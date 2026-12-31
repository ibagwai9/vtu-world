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
 * SMEPlugAdapter
 *
 * Provider adapter for https://smeplug.ng (v2 secret key).
 * Docs: https://documenter.getpostman.com/view/2351511/SzS5umB5
 *
 * Auth:   Authorization: Bearer <SMEPLUG_API_KEY>
 * Base:   https://smeplug.ng/api/v1
 *
 * Endpoints used:
 *   GET  /data/plans              — plan list grouped by network id
 *   POST /data/purchase           — { network_id, plan_id, phone, customer_reference }
 *   GET  /transactions/{ref}      — requery by our customer_reference (or their reference)
 *   GET  /account/balance         — wallet balance (naira)
 *
 * Data only (ZenVTU uses MySubWallet for airtime).
 */
@Injectable()
export class SmePlugAdapter implements ProviderAdapter {
  readonly name = 'smeplug';

  private readonly client: AxiosInstance;
  private readonly logger = new Logger(SmePlugAdapter.name);

  private static readonly NETWORK_ID: Record<string, number> = {
    mtn: 1,
    airtel: 2,
    '9mobile': 3,
    etisalat: 3,
    glo: 4,
  };

  private static readonly NETWORK_NAME: Record<string, string> = {
    '1': 'mtn',
    '2': 'airtel',
    '3': '9mobile',
    '4': 'glo',
  };

  constructor(config: ConfigService) {
    const baseUrl = config.get<string>('SMEPLUG_BASE_URL', 'https://smeplug.ng/api/v1');
    const apiKey = config.get<string>('SMEPLUG_API_KEY', '');

    this.client = axios.create({
      baseURL: baseUrl.replace(/\/$/, ''),
      headers: {
        Authorization: `Bearer ${apiKey}`,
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
    return { valid: true };
  }

  async getPlans(service: ServiceType, network?: string): Promise<Plan[]> {
    if (service !== 'data') return [];

    try {
      const res = await this.client.get<{
        status?: boolean;
        data?: Record<string, SmePlugPlan[]>;
      }>('/data/plans');

      const byNetwork = res.data?.data ?? {};
      const wanted = network ? SmePlugAdapter.NETWORK_ID[network.toLowerCase()] : undefined;
      const plans: Plan[] = [];

      for (const [networkKey, list] of Object.entries(byNetwork)) {
        const networkId = Number(networkKey);
        if (wanted && networkId !== wanted) continue;
        if (!Array.isArray(list)) continue;
        for (const p of list) {
          const price = Number(p.price);
          if (!Number.isFinite(price) || price <= 0) continue;
          const validity = this.parseValidity(p.name);
          plans.push({
            id: String(p.id),
            externalId: String(p.id),
            name: p.name,
            description: p.dispense_method,
            priceKobo: Math.round(price * 100),
            ...(validity ? { validity } : {}),
            metadata: {
              networkId,
              telcoPrice: Number(p.telco_price ?? 0),
            },
          });
        }
      }

      return plans;
    } catch (err) {
      this.logger.error(`SMEPlug getPlans error: ${this.describeError(err)}`);
      return [];
    }
  }

  async purchase(
    payload: PurchasePayload,
    idempotencyKey: string,
  ): Promise<ProviderPurchaseResult> {
    if (payload.serviceType !== 'data') {
      return {
        providerReference: idempotencyKey,
        status: 'failed',
        message: `SMEPlug adapter does not support ${payload.serviceType}`,
      };
    }

    const networkId = payload.network
      ? SmePlugAdapter.NETWORK_ID[payload.network.toLowerCase()]
      : undefined;
    if (!networkId) {
      return {
        providerReference: idempotencyKey,
        status: 'failed',
        message: `Unknown network: ${payload.network ?? 'none'}`,
      };
    }

    const planId = payload.planId ? Number(payload.planId) : NaN;
    if (!Number.isFinite(planId) || planId <= 0) {
      return {
        providerReference: idempotencyKey,
        status: 'failed',
        message: 'planId is required for data purchase',
      };
    }

    try {
      const res = await this.client.post<{
        status?: boolean;
        message?: string;
        msg?: string;
        data?: {
          reference?: string;
          msg?: string;
          message?: string;
          current_status?: string;
        };
      }>('/data/purchase', {
        network_id: networkId,
        plan_id: planId,
        phone: this.normalizePhone(payload.recipient),
        customer_reference: idempotencyKey,
      });

      const body = res.data ?? {};
      const data = body.data ?? {};
      const message = data.msg ?? data.message ?? body.message ?? body.msg;

      if (body.status === false) {
        return {
          providerReference: data.reference ?? idempotencyKey,
          status: 'failed',
          message: message ?? 'Provider rejected the order',
          rawResponse: body,
        };
      }

      // Some channels return data.current_status; others only report success
      // inline with a "successfully" message. Anything else is pending and
      // must be confirmed with /transactions/{reference}.
      let status: 'pending' | 'success' | 'failed';
      if (typeof data.current_status === 'string' && data.current_status.length > 0) {
        status = this.mapStatus(data.current_status);
      } else if (/success/i.test(message ?? '')) {
        status = 'success';
      } else {
        status = 'pending';
      }

      return {
        providerReference: data.reference ?? idempotencyKey,
        status,
        message,
        rawResponse: body,
      };
    } catch (err) {
      return this.fromPurchaseError(err, idempotencyKey, 'purchaseData');
    }
  }

  /**
   * Requery a purchase. `reference` may be SMEPlug's reference or the
   * customer_reference we sent (our idempotency key). Read-only; never
   * re-charges.
   */
  async requery(reference: string): Promise<ProviderPurchaseResult> {
    try {
      const res = await this.client.get<{
        status?: string | boolean;
        reference?: string;
        customer_reference?: string;
        type?: string;
        beneficiary?: string;
        memo?: string;
        response?: string;
        message?: string;
      }>(`/transactions/${encodeURIComponent(reference)}`);

      const body = res.data ?? {};
      if (body.status === false) {
        return {
          providerReference: reference,
          status: 'failed',
          message: body.message ?? 'Transaction not found on provider',
          rawResponse: body,
        };
      }

      const rawStatus = typeof body.status === 'string' ? body.status : '';
      return {
        providerReference: body.reference ?? reference,
        status: this.mapStatus(rawStatus),
        message: body.response || body.memo || body.message,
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

  async handleWebhook(rawPayload: unknown): Promise<WebhookResult> {
    const body = (rawPayload ?? {}) as {
      transaction?: {
        status?: string;
        reference?: string;
        customer_reference?: string;
        response?: string;
        memo?: string;
      };
      status?: string;
      reference?: string;
      customer_reference?: string;
      response?: string;
      memo?: string;
    };
    const tx = body.transaction ?? body;

    return {
      providerReference: tx.customer_reference || tx.reference || '',
      status: this.mapStatus(tx.status),
      message: tx.response || tx.memo,
    };
  }

  async checkBalance(): Promise<ProviderBalanceResult> {
    const start = Date.now();
    const retrievedAt = new Date().toISOString();
    try {
      const res = await this.client.get<{ balance?: number | string }>('/account/balance');
      const raw = Number(res.data?.balance ?? 0);
      return {
        balanceKobo: Math.round((Number.isFinite(raw) ? raw : 0) * 100),
        balanceDisplay: `₦${(Number.isFinite(raw) ? raw : 0).toLocaleString('en-NG', {
          minimumFractionDigits: 2,
        })}`,
        retrievedAt,
        rawResponse: res.data,
      };
    } catch (error) {
      this.logger.error(`SMEPlug checkBalance error: ${this.describeError(error)}`);
      throw Object.assign(new Error('SMEPlug balance check failed'), {
        latencyMs: Date.now() - start,
      });
    }
  }

  async testConnection(): Promise<ProviderTestResult> {
    const start = Date.now();
    try {
      await this.client.get('/account/balance');
      return { reachable: true, latencyMs: Date.now() - start };
    } catch (error) {
      return {
        reachable: false,
        latencyMs: Date.now() - start,
        message: this.describeError(error),
      };
    }
  }

  /** A provider HTTP error means the order was rejected. A timeout or network
   *  error leaves the outcome unknown — report 'pending' so the reconciler
   *  requeries with the original customer_reference. */
  private fromPurchaseError(
    err: unknown,
    idempotencyKey: string,
    action: string,
  ): ProviderPurchaseResult {
    if (axios.isAxiosError(err)) {
      if (err.response) {
        const data = err.response.data as
          | { message?: string; msg?: string; data?: { msg?: string; message?: string } }
          | undefined;
        const providerMessage = data?.message ?? data?.msg ?? data?.data?.msg ?? data?.data?.message;
        this.logger.error(
          `SMEPlug ${action} failed (${err.response.status}): ${providerMessage ?? err.message}`,
        );
        return {
          providerReference: idempotencyKey,
          status: 'failed',
          message: providerMessage ?? 'Provider request failed',
          rawResponse: data,
        };
      }
      this.logger.warn(`SMEPlug ${action} network error: ${err.message}`);
      return {
        providerReference: idempotencyKey,
        status: 'pending',
        message: 'Provider did not respond in time; status will be checked',
      };
    }
    this.logger.error(`SMEPlug ${action} error: ${this.describeError(err)}`);
    return {
      providerReference: idempotencyKey,
      status: 'failed',
      message: 'Provider request failed',
    };
  }

  private mapStatus(status?: string | boolean): 'pending' | 'success' | 'failed' {
    if (status === true) return 'success';
    const value = (typeof status === 'string' ? status : '').toLowerCase().trim();
    if (['success', 'successful', 'completed', 'delivered'].includes(value)) return 'success';
    if (['pending', 'process', 'processing', 'initiated', 'queued'].includes(value)) {
      return 'pending';
    }
    return 'failed';
  }

  /** SMEPlug examples use the 11-digit local number. */
  private normalizePhone(raw: string): string {
    const digits = raw.replace(/\D/g, '');
    if (digits.startsWith('234') && digits.length === 13) return `0${digits.slice(3)}`;
    return digits;
  }

  private parseValidity(name: string): string | undefined {
    const days = /(\d+)\s*days?/i.exec(name)?.[1];
    if (days) return `${days} days`;
    if (/weekly/i.test(name)) return '7 days';
    if (/monthly/i.test(name)) return '30 days';
    return undefined;
  }

  private describeError(err: unknown): string {
    if (err instanceof Error) return err.message;
    return 'Unknown error';
  }
}

interface SmePlugPlan {
  id: number | string;
  name: string;
  price: string | number;
  telco_price?: string | number;
  dispense_method?: string;
}
