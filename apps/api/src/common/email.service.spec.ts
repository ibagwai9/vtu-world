import { ServiceUnavailableException } from '@nestjs/common';
import { EmailService } from './email.service';

describe('EmailService', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('sends an OTP email through the Resend API when RESEND_API_KEY is set', async () => {
    process.env.NODE_ENV = 'production';
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.EMAIL_FROM = 'ZenVTU <noreply@zenvtu.com>';
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock as unknown as typeof fetch;

    const service = new EmailService();
    await service.sendOtpCode({
      to: 'user@example.com',
      code: '123456',
      purpose: 'change_email',
      brandName: 'ZenVTU',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({ method: 'POST' }),
    );
    const body = JSON.parse((fetchMock.mock.calls[0][1] as { body: string }).body);
    expect(body).toMatchObject({
      from: 'ZenVTU <noreply@zenvtu.com>',
      to: ['user@example.com'],
    });
    expect(body.text).toContain('123456');
  });

  it('fails clearly in production when no email provider is configured', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.RESEND_API_KEY;

    const service = new EmailService();
    await expect(
      service.sendOtpCode({
        to: 'user@example.com',
        code: '123456',
        purpose: 'change_email',
        brandName: 'ZenVTU',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('logs the code instead of sending in development', async () => {
    process.env.NODE_ENV = 'test';
    delete process.env.RESEND_API_KEY;
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    const service = new EmailService();
    await expect(
      service.sendOtpCode({
        to: 'user@example.com',
        code: '123456',
        purpose: 'login',
        brandName: 'ZenVTU',
      }),
    ).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('turns a provider error into a clear service error', async () => {
    process.env.NODE_ENV = 'production';
    process.env.RESEND_API_KEY = 're_test_key';
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 422,
      text: jest.fn().mockResolvedValue('invalid from'),
    }) as unknown as typeof fetch;

    const service = new EmailService();
    await expect(
      service.sendOtpCode({
        to: 'user@example.com',
        code: '123456',
        purpose: 'login',
        brandName: 'ZenVTU',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
