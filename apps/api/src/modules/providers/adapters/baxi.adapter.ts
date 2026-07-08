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
 * BaxiAdapter
 *
 * Concrete implementation of ProviderAdapter for Baxi (BaxiBox) API.
 * Docs: https://baxi.co
 */
@Injectable()
export class BaxiAdapter implements ProviderAdapter {
  readonly name = 'baxi';
  private readonly client: AxiosInstance;
  private readonly logger = new Logger(BaxiAdapter.name);

  constructor(private readonly config: ConfigService) {
    this.client = axios.create({
      baseURL: config.get<string>(
        'BAXI_BASE_URL',
        'https://payments.baxibox.com/api/identity/sandbox',
      ),
      headers: {
        'x-api-key': config.get<string>('BAXI_API_KEY', ''),
        'Content-Type': 'application/json',
      },
      timeout: 30_000,
    });
  }

  async validateRecipient(
    _service: ServiceType,
    identifier: string,
    _network?: string,
  ): Promise<ValidationResult> {
    try {
      const response = await this.client.post<{
        code?: number;
        data?: { customerName?: string; address?: string };
      }>('/verify', { smartcard_number: identifier });

      return {
        valid: response.data.code === 200,
        meta: {
          name: response.data.data?.customerName,
          address: response.data.data?.address,
        },
      };
    } catch (error) {
      this.logger.error('Baxi validateRecipient error', error);
      return { valid: false };
    }
  }

  async getPlans(service: ServiceType, network?: string): Promise<Plan[]> {
    try {
      const response = await this.client.get<{
        data?: Array<{ id: string; name: string; price: number; code?: string }>;
      }>(`/services/${service}/${network ?? ''}/products`);

      return (response.data.data ?? []).map((p) => ({
        id: String(p.id),
        name: p.name,
        externalId: p.code ?? String(p.id),
        priceKobo: p.price * 100,
      }));
    } catch (error) {
      this.logger.error('Baxi getPlans error', error);
      return [];
    }
  }

  async purchase(
    payload: PurchasePayload,
    idempotencyKey: string,
  ): Promise<ProviderPurchaseResult> {
    try {
      const response = await this.client.post<{
        code?: number;
        data?: { transactionReference?: string };
        message?: string;
      }>('/topup', {
        agentId: this.config.get<string>('BAXI_AGENT_ID'),
        agentReference: idempotencyKey,
        service_type: payload.serviceType,
        amount: payload.amountKobo / 100,
        phone: payload.recipient,
        plan: payload.planId,
      });

      const isSuccess = response.data.code === 200;

      return {
        providerReference: response.data.data?.transactionReference ?? idempotencyKey,
        status: isSuccess ? 'success' : 'failed',
        message: response.data.message,
        rawResponse: response.data,
      };
    } catch (error) {
      this.logger.error('Baxi purchase error', error);
      return {
        providerReference: idempotencyKey,
        status: 'failed',
        message: 'Provider request failed',
      };
    }
  }

  async handleWebhook(rawPayload: unknown, _signature?: string): Promise<WebhookResult> {
    const payload = rawPayload as {
      agentReference?: string;
      transactionRef?: string;
      status?: string;
      message?: string;
    };

    return {
      providerReference: payload.transactionRef ?? payload.agentReference ?? '',
      status: payload.status === 'successful' ? 'success' : 'failed',
      message: payload.message,
    };
  }

  // ── Balance check ─────────────────────────────────────────────────────────

  async checkBalance(): Promise<ProviderBalanceResult> {
    const start = Date.now();
    const retrievedAt = new Date().toISOString();
    try {
      const response = await this.client.get<{
        code?: number;
        data?: { wallet_balance?: number | string };
        message?: string;
      }>('/balance');

      const raw = Number(response.data.data?.wallet_balance ?? 0);
      const balanceKobo = Math.round(raw * 100);

      return {
        balanceKobo,
        balanceDisplay: `₦${raw.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`,
        retrievedAt,
        rawResponse: response.data,
      };
    } catch (error) {
      this.logger.error('Baxi checkBalance error', error);
      const latencyMs = Date.now() - start;
      throw Object.assign(new Error('Baxi balance check failed'), { latencyMs });
    }
  }

  // ── Test connection ───────────────────────────────────────────────────────

  async testConnection(): Promise<ProviderTestResult> {
    const start = Date.now();
    try {
      await this.client.get('/balance');
      return { reachable: true, latencyMs: Date.now() - start };
    } catch (error) {
      const latencyMs = Date.now() - start;
      const msg = error instanceof Error ? error.message : 'Connection failed';
      this.logger.warn(`Baxi testConnection failed: ${msg}`);
      return { reachable: false, latencyMs, message: msg };
    }
  }
}
