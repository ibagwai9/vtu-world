import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { OtpRequestDto } from './dto/otp.dto';

describe('AuthService email identity', () => {
  const password = 'Secret123';
  let passwordHash: string;

  beforeAll(async () => {
    passwordHash = await argon2.hash(password);
  });

  const emailUser = () => ({
    id: 'u1',
    phone: '07035384184',
    email: 'user@example.com',
    pendingEmail: null,
    firstName: 'Emeka',
    lastName: 'Okonkwo',
    passwordHash,
    pinHash: 'hash',
    kycTier: 'TIER0',
    isActive: true,
    isSuspended: false,
    phoneVerified: true,
    createdAt: new Date('2026-12-22T15:51:47.367Z'),
    roleAssignments: [{ role: { name: 'user' } }],
  });

  function build(opts: {
    findFirst?: jest.Mock;
    findUnique?: jest.Mock;
    update?: jest.Mock;
    otp?: Record<string, jest.Mock>;
    issueTokens?: jest.Mock;
    jwtVerify?: jest.Mock;
  } = {}) {
    const user = emailUser();
    const findFirst = opts.findFirst ?? jest.fn().mockResolvedValue(user);
    const findUnique = opts.findUnique ?? jest.fn().mockResolvedValue(user);
    const update = opts.update ?? jest.fn().mockResolvedValue(user);
    const otp = {
      verify: jest.fn().mockResolvedValue(undefined),
      verifyAny: jest.fn().mockResolvedValue(undefined),
      generateAndSend: jest.fn().mockResolvedValue(undefined),
      generateAndSendEmail: jest.fn().mockResolvedValue(undefined),
      ...(opts.otp ?? {}),
    };
    const tokens = {
      issueTokens:
        opts.issueTokens ??
        jest.fn().mockResolvedValue({ accessToken: 'at', refreshToken: 'rt', expiresIn: 900 }),
      revokeFamily: jest.fn().mockResolvedValue(undefined),
    };
    const jwt = {
      sign: jest.fn().mockReturnValue('signed-token'),
      verify: opts.jwtVerify ?? jest.fn(),
    };
    const prisma = { user: { findFirst, findUnique, update } };
    const service = new AuthService(prisma as never, otp as never, tokens as never, jwt as never);
    return { service, findFirst, findUnique, update, otp, tokens, jwt };
  }

  describe('login', () => {
    it('signs in with email (case-insensitive) and the same password flow', async () => {
      const { service, findFirst, tokens } = build();
      const result = await service.login({
        email: 'User@Example.com',
        password,
        deviceId: 'd1',
      });
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { email: { equals: 'user@example.com', mode: 'insensitive' } },
        }),
      );
      expect(tokens.issueTokens).toHaveBeenCalledWith(
        { id: 'u1', phone: '07035384184' },
        'd1',
        undefined,
        undefined,
      );
      expect(result.user).toMatchObject({ email: 'user@example.com', phone: '07035384184' });
    });

    it('keeps phone login working exactly as before', async () => {
      const { service, findUnique, findFirst, tokens } = build();
      const result = await service.login({
        phone: '07035384184',
        password,
        deviceId: 'd1',
      });
      expect(findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { phone: '07035384184' } }),
      );
      expect(findFirst).not.toHaveBeenCalled();
      expect(tokens.issueTokens).toHaveBeenCalledWith(
        { id: 'u1', phone: '07035384184' },
        'd1',
        undefined,
        undefined,
      );
      expect(result.user.phone).toBe('07035384184');
    });

    it('rejects an unknown email with a generic message', async () => {
      const { service } = build({ findFirst: jest.fn().mockResolvedValue(null) });
      await expect(
        service.login({ email: 'nobody@example.com', password, deviceId: 'd1' }),
      ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
    });

    it('rejects a phone login with the original message', async () => {
      const { service } = build({ findUnique: jest.fn().mockResolvedValue(null) });
      await expect(
        service.login({ phone: '07035384184', password, deviceId: 'd1' }),
      ).rejects.toThrow(new UnauthorizedException('Invalid phone number or password'));
    });

    it('requires a phone number or an email address', async () => {
      const { service } = build();
      await expect(service.login({ password, deviceId: 'd1' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects an invalid email in the DTO', async () => {
      const dto = plainToInstance(LoginDto, {
        email: 'not-an-email',
        password,
        deviceId: 'd1',
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'email')).toBe(true);
    });
  });

  describe('OTP flows', () => {
    it('requests an OTP by email', async () => {
      const { service, otp } = build();
      await service.requestOtp({ email: 'User@Example.com', purpose: 'reset_password' });
      expect(otp.generateAndSendEmail).toHaveBeenCalledWith(
        'user@example.com',
        'reset_password',
        expect.anything(),
      );
      expect(otp.generateAndSend).not.toHaveBeenCalled();
    });

    it('requests an OTP by phone as before', async () => {
      const { service, otp } = build();
      await service.requestOtp({ phone: '07035384184', purpose: 'login' });
      expect(otp.generateAndSend).toHaveBeenCalledWith(
        '07035384184',
        'login',
        expect.anything(),
      );
      expect(otp.generateAndSendEmail).not.toHaveBeenCalled();
    });

    it('verifies an email OTP and signs the user in', async () => {
      const { service, otp, tokens } = build();
      const result = await service.verifyOtp(
        { email: 'User@Example.com', code: '123456', purpose: 'login' },
        'd1',
      );
      expect(otp.verify).toHaveBeenCalledWith('user@example.com', '123456', 'login');
      expect(tokens.issueTokens).toHaveBeenCalled();
      expect(result).toMatchObject({ accessToken: 'at' });
    });

    it('rejects an OTP request with neither phone nor email', async () => {
      const dto = plainToInstance(OtpRequestDto, { purpose: 'login' });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0); // DTO allows either; the service enforces one
      const { service } = build();
      await expect(service.requestOtp(dto)).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('PIN reset by email', () => {
    it('sends the PIN reset code to the email when email channel is chosen', async () => {
      const { service, otp } = build();
      const result = await service.requestPinReset('u1', undefined, { channel: 'email' });
      expect(otp.generateAndSendEmail).toHaveBeenCalledWith(
        'user@example.com',
        'reset_pin',
        expect.anything(),
      );
      expect(result.message).toContain('email');
    });

    it('keeps the SMS channel as the default', async () => {
      const { service, otp } = build();
      await service.requestPinReset('u1');
      expect(otp.generateAndSend).toHaveBeenCalledWith(
        '07035384184',
        'reset_pin',
        expect.anything(),
      );
    });

    it('rejects the email channel when the account has no email', async () => {
      const { service } = build({
        findUnique: jest.fn().mockResolvedValue({ ...emailUser(), email: null }),
      });
      await expect(
        service.requestPinReset('u1', undefined, { channel: 'email' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('accepts a reset PIN code sent to either phone or email', async () => {
      const { service, otp } = build();
      const result = await service.verifyPinReset('u1', { code: '123456' });
      expect(otp.verifyAny).toHaveBeenCalledWith(
        ['07035384184', 'user@example.com'],
        '123456',
        'reset_pin',
      );
      expect(result.pinResetToken).toBe('signed-token');
    });
  });

  describe('password reset with email', () => {
    it('accepts an email that matches the reset token owner', async () => {
      const { service, jwt, update } = build({
        jwtVerify: jest.fn().mockReturnValue({
          sub: 'u1',
          phone: '07035384184',
          purpose: 'password_reset',
        }),
      });
      await service.resetPassword({
        email: 'User@Example.com',
        resetToken: 'tok',
        password: 'NewSecret123',
      });
      expect(jwt.verify).toHaveBeenCalled();
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'u1' },
          data: { passwordHash: expect.any(String) },
        }),
      );
    });

    it('rejects an email that does not belong to the reset token owner', async () => {
      const { service } = build({
        jwtVerify: jest.fn().mockReturnValue({
          sub: 'u1',
          phone: '07035384184',
          purpose: 'password_reset',
        }),
      });
      await expect(
        service.resetPassword({
          email: 'other@example.com',
          resetToken: 'tok',
          password: 'NewSecret123',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
