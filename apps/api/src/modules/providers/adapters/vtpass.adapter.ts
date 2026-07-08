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
 * VtpassAdapter
 *
 * Concrete implementation of ProviderAdapter for VTpass API.
 * Maps VTpass-specific responses to the normalized interface.
 *
 * Docs: https://vtpass.com/documentation/
 */
@Injectable()
export class VtpassAdapter implements ProviderAdapter {
  readonly name = 'vtpass';
  private readonly client: AxiosInstance;
  private readonly logger = new Logger(VtpassAdapter.name);

  constructor(private readonly config: ConfigService) {
    this.client = axios.create({
      baseURL: config.get<string>('VTPASS_BASE_URL', 'https://sandbox.vtpass.com/api'),
      headers: {
        'api-key': config.get<string>('VTPASS_API_KEY', ''),
        'secret-key': config.get<string>('VTPASS_SECRET_KEY', ''),
        'Content-Type': 'application/json',
      },
      timeout: 30_000,
    });
  }

  async validateRecipient(
    _service: ServiceType,
    identifier: string,
    network?: string,
  ): Promise<ValidationResult> {
    try {
      const response = await this.client.post<{
        content?: { Customer_Name?: string; Address?: string };
        code?: string;
      }>('/merchant-verify', {
        billersCode: identifier,
        serviceID: network,
        type: 'prepaid',
      });

      const content = response.data.content;
      return {
        valid: response.data.code === '000',
        meta: {
          name: content?.Customer_Name,
          address: content?.Address,
        },
      };
    } catch (error) {
      this.logger.error('VTpass validateRecipient error', error);
      return { valid: false };
    }
  }

  async getPlans(service: ServiceType, network?: string): Promise<Plan[]> {
    try {
      const serviceId = this.mapServiceId(service, network);
      const response = await this.client.get<{
        content?: {
          varations?: Array<{
            variation_code: string;
            name: string;
            variation_amount: string;
          }>;
        };
      }>(`/service-variations?serviceID=${serviceId}`);

      return (response.data.content?.varations ?? []).map((v) => ({
        id: v.variation_code,
        name: v.name,
        externalId: v.variation_code,
        priceKobo: Math.round(parseFloat(v.variation_amount) * 100),
      }));
    } catch (error) {
      this.logger.error('VTpass getPlans error', error);
      return [];
    }
  }

  async purchase(
    payload: PurchasePayload,
    idempotencyKey: string,
  ): Promise<ProviderPurchaseResult> {
    try {
      const response = await this.client.post<{
        code?: string;
        content?: { transactions?: { transactionId?: string } };
        response_description?: string;
      }>('/pay', {
        request_id: idempotencyKey,
        serviceID: this.mapServiceId(payload.serviceType, payload.network),
        billersCode: payload.recipient,
        variation_code: payload.planId,
        amount: payload.amountKobo / 100, // VTpass uses Naira
        phone: payload.recipient,
      });

      const isSuccess = response.data.code === '000';
      const transactionId =
        response.data.content?.transactions?.transactionId ?? idempotencyKey;

      return {
        providerReference: transactionId,
        status: isSuccess ? 'success' : 'failed',
        message: response.data.response_description,
        rawResponse: response.data,
      };
    } catch (error) {
      this.logger.error('VTpass purchase error', error);
      return {
        providerReference: idempotencyKey,
        status: 'failed',
        message: 'Provider request failed',
      };
    }
  }

  async handleWebhook(rawPayload: unknown, _signature?: string): Promise<WebhookResult> {
    // VTpass sends async callbacks — normalize here
    const payload = rawPayload as {
      requestId?: string;
      transactionId?: string;
      code?: string;
      response_description?: string;
    };

    return {
      providerReference: payload.transactionId ?? payload.requestId ?? '',
      status: payload.code === '000' ? 'success' : 'failed',
      message: payload.response_description,
    };
  }

  // ── Balance check ─────────────────────────────────────────────────────────

  async checkBalance(): Promise<ProviderBalanceResult> {
    const start = Date.now();
    const retrievedAt = new Date().toISOString();
    try {
      const response = await this.client.get<{
        code?: string;
        wallet_balance?: number | string;
        message?: string;
      }>('/balance');

      const raw = Number(response.data.wallet_balance ?? 0);
      const balanceKobo = Math.round(raw * 100);

      return {
        balanceKobo,
        balanceDisplay: `₦${raw.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`,
        retrievedAt,
        rawResponse: response.data,
      };
    } catch (error) {
      this.logger.error('VTpass checkBalance error', error);
      const latencyMs = Date.now() - start;
      throw Object.assign(new Error('VTpass balance check failed'), { latencyMs });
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
      this.logger.warn(`VTpass testConnection failed: ${msg}`);
      return { reachable: false, latencyMs, message: msg };
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private mapServiceId(service: ServiceType, network?: string): string {
    const map: Record<string, string> = {
      'airtime:mtn': 'mtn',
      'airtime:glo': 'glo',
      'airtime:airtel': 'airtel',
      'airtime:9mobile': '9mobile',
      'data:mtn': 'mtn-data',
      'data:glo': 'glo-data',
      'data:airtel': 'airtel-data',
      'data:9mobile': 'etisalat-data',
      'cable:dstv': 'dstv',
      'cable:gotv': 'gotv',
      'cable:startimes': 'startimes',
      'electricity:ekedc': 'ekedc',
      'electricity:ikedc': 'ikeja-electric',
      'electricity:aedc': 'abuja-electric',
      'education:waec': 'waec',
      'education:neco': 'neco',
      'education:jamb': 'jamb',
    };

    const key = network ? `${service}:${network}` : service;
    return map[key] ?? service;
  }
}
