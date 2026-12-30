import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import axios from 'axios';

export interface PaystackAccount {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
}

interface PaystackCustomerResponse {
  status: boolean;
  message: string;
  data?: { customer_code?: string; email?: string };
}

interface PaystackDvaResponse {
  status: boolean;
  message: string;
  data?: {
    bank?: { name?: string; slug?: string; id?: number };
    account_name?: string;
    account_number?: string;
    active?: boolean;
    customer?: { customer_code?: string };
  };
}

const PAYSTACK_BASE_URL = 'https://api.paystack.co';

/**
 * Paystack customer + dedicated virtual account (DVA) client.
 * Primary virtual account provider for ZenVTU wallet funding.
 */
@Injectable()
export class PaystackService {
  private readonly logger = new Logger(PaystackService.name);

  private get secretKey(): string {
    return process.env.PAYSTACK_SECRET_KEY ?? '';
  }

  isConfigured(): boolean {
    const key = this.secretKey;
    return key.length > 0 && !key.includes('REPLACE') && !key.includes('CHANGEME');
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.secretKey}`,
      'Content-Type': 'application/json',
    };
  }

  private normalizePhone(phone: string): string {
    const digits = phone.replace(/[^\d+]/g, '');
    if (digits.startsWith('+')) return digits;
    if (digits.startsWith('0')) return `+234${digits.slice(1)}`;
    if (digits.startsWith('234')) return `+${digits}`;
    return `+234${digits}`;
  }

  private async findCustomerCodeByEmail(email: string): Promise<string | null> {
    try {
      const response = await axios.get<{
        status: boolean;
        data?: Array<{ customer_code?: string; email?: string }>;
      }>(`${PAYSTACK_BASE_URL}/customer`, {
        params: { email },
        headers: this.headers(),
        timeout: 20_000,
      });
      const match = (response.data.data ?? []).find(
        (item) => item.email?.toLowerCase() === email.toLowerCase(),
      );
      return match?.customer_code ?? null;
    } catch {
      return null;
    }
  }

  async createCustomer(input: {
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
  }): Promise<string> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException('Paystack is not configured');
    }

    try {
      const response = await axios.post<PaystackCustomerResponse>(
        `${PAYSTACK_BASE_URL}/customer`,
        {
          email: input.email,
          first_name: input.firstName,
          last_name: input.lastName,
          phone: this.normalizePhone(input.phone),
        },
        { headers: this.headers(), timeout: 20_000 },
      );
      const code = response.data.data?.customer_code;
      if (!response.data.status || !code) {
        throw new UnprocessableEntityException(
          response.data.message || 'Unable to create Paystack customer',
        );
      }
      return code;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const message =
          (error.response?.data as { message?: string } | undefined)?.message ?? error.message;
        // Customer already exists on this integration — reuse it.
        if (status === 400 && /exist/i.test(message)) {
          const existing = await this.findCustomerCodeByEmail(input.email);
          if (existing) return existing;
        }
        this.logger.error(`Paystack customer creation failed: HTTP ${status ?? 'n/a'}: ${message}`);
        throw new UnprocessableEntityException(message || 'Unable to create Paystack customer');
      }
      throw error;
    }
  }

  async createDedicatedAccount(customerCode: string): Promise<{
    accountReference: string;
    accountName: string;
    accounts: PaystackAccount[];
    status: string;
  }> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException('Paystack is not configured');
    }

    let response;
    try {
      response = await axios.post<PaystackDvaResponse>(
        `${PAYSTACK_BASE_URL}/dedicated_account`,
        { customer: customerCode, preferred_bank: 'wema-bank' },
        { headers: this.headers(), timeout: 30_000 },
      );
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const message =
          (error.response?.data as { message?: string } | undefined)?.message ?? error.message;
        this.logger.error(`Paystack DVA creation failed: HTTP ${status ?? 'n/a'}: ${message}`);
        throw new UnprocessableEntityException(
          message || 'Unable to create Paystack virtual account',
        );
      }
      throw error;
    }

    const body = response.data;
    const account = body.data;
    if (!body.status || !account?.account_number) {
      throw new UnprocessableEntityException(
        body.message || 'Paystack did not return a virtual account',
      );
    }

    const accountName = account.account_name ?? 'ZenVTU';
    return {
      accountReference: `zenvtu_${customerCode}`,
      accountName,
      accounts: [
        {
          bankCode: account.bank?.slug ?? String(account.bank?.id ?? 'paystack'),
          bankName: account.bank?.name ?? 'Wema Bank',
          accountNumber: account.account_number,
          accountName,
        },
      ],
      status: account.active === false ? 'INACTIVE' : 'ACTIVE',
    };
  }
}
