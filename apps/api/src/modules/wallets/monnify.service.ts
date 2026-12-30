import { Injectable, Logger, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import axios from 'axios';
import * as crypto from 'crypto';

export interface MonnifyAccount {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
}

interface MonnifyAuthResponse {
  requestSuccessful: boolean;
  responseMessage?: string;
  responseBody?: {
    accessToken?: string;
    expiresIn?: number;
  };
}

interface MonnifyReservedAccountResponse {
  requestSuccessful: boolean;
  responseMessage?: string;
  responseBody?: {
    accountReference?: string;
    accountName?: string;
    customerEmail?: string;
    customerName?: string;
    contractCode?: string;
    status?: string;
    accounts?: MonnifyAccount[];
  };
}

@Injectable()
export class MonnifyService {
  private readonly logger = new Logger(MonnifyService.name);
  private token: string | null = null;
  private tokenExpiresAt = 0;

  private get baseUrl(): string {
    return (process.env.MONNIFY_BASE_URL ?? 'https://api.monnify.com').replace(/\/+$/, '');
  }

  private get apiKey(): string {
    return process.env.MONNIFY_API_KEY ?? '';
  }

  private get secretKey(): string {
    return process.env.MONNIFY_SECRET_KEY ?? '';
  }

  private get contractCode(): string {
    return process.env.MONNIFY_CONTRACT_CODE ?? '';
  }

  isConfigured(): boolean {
    const values = [this.apiKey, this.secretKey, this.contractCode];
    return values.every((value) => value.length > 0 && value !== 'CHANGEME' && !value.includes('CHANGEME'));
  }

  private async getAccessToken(): Promise<string> {
    if (this.token && Date.now() < this.tokenExpiresAt) {
      return this.token;
    }

    const credentials = Buffer.from(`${this.apiKey}:${this.secretKey}`).toString('base64');
    let response;
    try {
      response = await axios.post<MonnifyAuthResponse>(
        `${this.baseUrl}/api/v1/auth/login`,
        {},
        {
          headers: {
            Authorization: `Basic ${credentials}`,
            'Content-Type': 'application/json',
          },
          timeout: 20_000,
        },
      );
    } catch (error) {
      this.logger.error(`Monnify authentication failed: ${this.describeError(error)}`);
      throw new UnprocessableEntityException('Unable to authenticate with Monnify');
    }

    const body = response.data;
    const accessToken = body.responseBody?.accessToken;
    if (!body.requestSuccessful || !accessToken) {
      throw new UnprocessableEntityException(body.responseMessage ?? 'Monnify authentication failed');
    }

    const expiresIn = body.responseBody?.expiresIn ?? 3600;
    this.token = accessToken;
    this.tokenExpiresAt = Date.now() + Math.max(60, expiresIn - 120) * 1000;
    return accessToken;
  }

  async createReservedAccount(input: {
    accountReference: string;
    accountName: string;
    customerEmail: string;
    customerName: string;
    bvn?: string;
  }): Promise<{
    accountReference: string;
    accountName: string;
    customerEmail: string | null;
    customerName: string | null;
    contractCode: string;
    status: string;
    accounts: MonnifyAccount[];
  }> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException('Monnify is not configured');
    }

    const token = await this.getAccessToken();
    let response;
    try {
      response = await axios.post<MonnifyReservedAccountResponse>(
        `${this.baseUrl}/api/v2/bank-transfer/reserved-accounts`,
        {
          accountReference: input.accountReference,
          accountName: input.accountName,
          currencyCode: 'NGN',
          contractCode: this.contractCode,
          customerEmail: input.customerEmail,
          customerName: input.customerName,
          getAllAvailableBanks: true,
          ...(input.bvn ? { bvn: input.bvn } : {}),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          timeout: 30_000,
        },
      );
    } catch (error) {
      this.logger.error(`Monnify reserved account creation failed: ${this.describeError(error)}`);
      throw new UnprocessableEntityException(
        this.monnifyErrorMessage(error) ?? 'Unable to create Monnify virtual account',
      );
    }

    const body = response.data;
    const account = body.responseBody;
    if (!body.requestSuccessful || !account) {
      throw new UnprocessableEntityException(body.responseMessage ?? 'Unable to create Monnify virtual account');
    }

    const accounts = (account.accounts ?? []).filter(
      (item): item is MonnifyAccount =>
        !!item &&
        typeof item.bankCode === 'string' &&
        typeof item.bankName === 'string' &&
        typeof item.accountNumber === 'string' &&
        typeof item.accountName === 'string',
    );
    if (accounts.length === 0) {
      throw new UnprocessableEntityException('Monnify did not return any bank accounts');
    }

    return {
      accountReference: account.accountReference ?? input.accountReference,
      accountName: account.accountName ?? input.accountName,
      customerEmail: account.customerEmail ?? input.customerEmail,
      customerName: account.customerName ?? input.customerName,
      contractCode: account.contractCode ?? this.contractCode,
      status: account.status ?? 'ACTIVE',
      accounts,
    };
  }

  verifyWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
    const secret = process.env.MONNIFY_WEBHOOK_SECRET || this.secretKey;
    if (!secret || !signature) return false;

    const expected = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
    const expectedBuf = Buffer.from(expected, 'utf8');
    const givenBuf = Buffer.from(signature.trim().toLowerCase(), 'utf8');
    return expectedBuf.length === givenBuf.length && crypto.timingSafeEqual(expectedBuf, givenBuf);
  }

  private monnifyErrorMessage(error: unknown): string | null {
    if (axios.isAxiosError(error)) {
      const data = error.response?.data as { responseMessage?: string; message?: string } | undefined;
      return data?.responseMessage ?? data?.message ?? null;
    }
    return null;
  }

  private describeError(error: unknown): string {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const message = this.monnifyErrorMessage(error) ?? error.message;
      return status ? `HTTP ${status}: ${message}` : message;
    }
    return error instanceof Error ? error.message : 'Unknown error';
  }
}
