import { BadRequestException, ConflictException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

describe('UsersService.updateProfile', () => {
  const baseUser = {
    id: 'u1',
    phone: '07035384184',
    email: 'old@example.com',
    pendingEmail: null as string | null,
    firstName: null,
    lastName: null,
    kycTier: 'TIER0',
    isActive: true,
    createdAt: new Date('2026-12-22T15:51:47.367Z'),
    pinHash: 'hash',
    roleAssignments: [{ role: { name: 'user' } }],
  };

  function build(opts: {
    update?: jest.Mock;
    findFirst?: jest.Mock;
    generateAndSendEmail?: jest.Mock;
    verify?: jest.Mock;
    current?: typeof baseUser;
  }) {
    const update = opts.update ?? jest.fn();
    const findFirst = opts.findFirst ?? jest.fn().mockResolvedValue(null);
    const otp = {
      generateAndSendEmail: opts.generateAndSendEmail ?? jest.fn().mockResolvedValue(undefined),
      verify: opts.verify ?? jest.fn().mockResolvedValue(undefined),
    };
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(opts.current ?? baseUser),
        findFirst,
        update,
      },
    };
    return { service: new UsersService(prisma as never, otp as never), update, findFirst, otp };
  }

  it('saves first name and last name and returns the profile', async () => {
    const update = jest.fn().mockResolvedValue({
      ...baseUser,
      email: 'old@example.com',
      firstName: 'Emeka',
      lastName: 'Okonkwo',
    });
    const { service, otp } = build({ update });

    const result = await service.updateProfile('u1', {
      firstName: ' Emeka ',
      lastName: 'Okonkwo',
    });

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'u1' },
        data: { firstName: 'Emeka', lastName: 'Okonkwo' },
      }),
    );
    expect(otp.generateAndSendEmail).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      email: 'old@example.com',
      pendingEmail: null,
      firstName: 'Emeka',
      lastName: 'Okonkwo',
      roles: ['user'],
      hasPin: true,
    });
  });

  it('does not touch email or send a code when the email is unchanged', async () => {
    const update = jest.fn().mockResolvedValue({ ...baseUser, firstName: 'Emeka' });
    const { service, otp } = build({ update });

    await service.updateProfile('u1', { firstName: 'Emeka', email: 'OLD@example.com' });

    expect(update.mock.calls[0][0].data).toEqual({ firstName: 'Emeka' });
    expect(otp.generateAndSendEmail).not.toHaveBeenCalled();
  });

  it('keeps the old email active and sends a code to the new email', async () => {
    const update = jest.fn().mockResolvedValue({
      ...baseUser,
      pendingEmail: 'new@example.com',
    });
    const { service, otp } = build({ update });

    const result = await service.updateProfile('u1', { email: ' New@Example.com ' });

    expect(otp.generateAndSendEmail).toHaveBeenCalledWith(
      'new@example.com',
      'change_email',
      expect.anything(),
    );
    const data = update.mock.calls[0][0].data;
    expect(data).toEqual({ pendingEmail: 'new@example.com' });
    expect(data.email).toBeUndefined();
    expect(result).toMatchObject({
      email: 'old@example.com',
      pendingEmail: 'new@example.com',
    });
  });

  it('does not change anything when sending the code fails', async () => {
    const update = jest.fn();
    const otpError = new Error('Could not send email');
    const { service } = build({
      update,
      generateAndSendEmail: jest.fn().mockRejectedValue(otpError),
    });

    await expect(service.updateProfile('u1', { email: 'new@example.com' })).rejects.toThrow(
      'Could not send email',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('returns a clear error when the email is already used by another account', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'other-user' });
    const update = jest.fn();
    const { service, otp } = build({ update, findFirst });

    await expect(service.updateProfile('u1', { email: 'taken@example.com' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(otp.generateAndSendEmail).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('maps a unique constraint race on save to a clear conflict', async () => {
    const update = jest.fn().mockRejectedValue({ code: 'P2002' });
    const { service } = build({ update });

    await expect(service.updateProfile('u1', { email: 'taken@example.com' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an invalid email address in the DTO', async () => {
    const dto = plainToInstance(UpdateProfileDto, { email: 'not-an-email' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]?.property).toBe('email');
  });
});

describe('UsersService.confirmEmailChange', () => {
  const baseUser = {
    id: 'u1',
    phone: '07035384184',
    email: 'old@example.com',
    pendingEmail: 'new@example.com' as string | null,
    firstName: 'Emeka',
    lastName: 'Okonkwo',
    kycTier: 'TIER0',
    isActive: true,
    createdAt: new Date('2026-12-22T15:51:47.367Z'),
    pinHash: 'hash',
    roleAssignments: [{ role: { name: 'user' } }],
  };

  function build(opts: {
    update?: jest.Mock;
    findFirst?: jest.Mock;
    verify?: jest.Mock;
    current?: typeof baseUser;
  }) {
    const update = opts.update ?? jest.fn();
    const verify = opts.verify ?? jest.fn().mockResolvedValue(undefined);
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(opts.current ?? baseUser),
        findFirst: opts.findFirst ?? jest.fn().mockResolvedValue(null),
        update,
      },
    };
    const otp = { verify };
    return { service: new UsersService(prisma as never, otp as never), update, verify };
  }

  it('switches to the new email after a valid code and clears the pending state', async () => {
    const update = jest.fn().mockResolvedValue({
      ...baseUser,
      email: 'new@example.com',
      pendingEmail: null,
    });
    const { service, verify } = build({ update });

    const result = await service.confirmEmailChange('u1', '123456');

    expect(verify).toHaveBeenCalledWith('new@example.com', '123456', 'change_email');
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'u1' },
        data: { email: 'new@example.com', pendingEmail: null },
      }),
    );
    expect(result).toMatchObject({ email: 'new@example.com', pendingEmail: null });
  });

  it('keeps the old email when the code is invalid', async () => {
    const update = jest.fn();
    const { service } = build({
      update,
      verify: jest.fn().mockRejectedValue(new BadRequestException('Invalid OTP code.')),
    });

    await expect(service.confirmEmailChange('u1', '000000')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('requires a pending email change', async () => {
    const { service, verify } = build({
      current: { ...baseUser, pendingEmail: null },
    });

    await expect(service.confirmEmailChange('u1', '123456')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects when another account took the email in the meantime', async () => {
    const update = jest.fn();
    const { service } = build({
      update,
      findFirst: jest.fn().mockResolvedValue({ id: 'other' }),
    });

    await expect(service.confirmEmailChange('u1', '123456')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(update).not.toHaveBeenCalled();
  });
});
