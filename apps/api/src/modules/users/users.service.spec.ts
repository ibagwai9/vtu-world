import { ConflictException } from '@nestjs/common';
import { UsersService } from './users.service';

describe('UsersService.updateProfile', () => {
  const baseUser = {
    id: 'u1',
    phone: '07035384184',
    email: 'old@example.com',
    firstName: null,
    lastName: null,
    kycTier: 'TIER0',
    isActive: true,
    createdAt: new Date('2026-12-22T15:51:47.367Z'),
    pinHash: 'hash',
    roleAssignments: [{ role: { name: 'user' } }],
  };

  function build(update: jest.Mock) {
    const prisma = { user: { update } };
    return new UsersService(prisma as never);
  }

  it('saves email, first name and last name and returns the profile', async () => {
    const update = jest.fn().mockResolvedValue({
      ...baseUser,
      email: 'new@example.com',
      firstName: 'Emeka',
      lastName: 'Okonkwo',
    });
    const service = build(update);

    const result = await service.updateProfile('u1', {
      email: 'new@example.com',
      firstName: ' Emeka ',
      lastName: 'Okonkwo',
    });

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'u1' },
        data: { email: 'new@example.com', firstName: 'Emeka', lastName: 'Okonkwo' },
      }),
    );
    expect(result).toMatchObject({
      email: 'new@example.com',
      firstName: 'Emeka',
      lastName: 'Okonkwo',
      roles: ['user'],
      hasPin: true,
    });
  });

  it('only updates the fields that were sent', async () => {
    const update = jest.fn().mockResolvedValue({ ...baseUser, firstName: 'Emeka' });
    const service = build(update);

    await service.updateProfile('u1', { firstName: 'Emeka' });

    expect(update.mock.calls[0][0].data).toEqual({ firstName: 'Emeka' });
  });

  it('returns a clear error when the email is already used by another account', async () => {
    const update = jest.fn().mockRejectedValue({ code: 'P2002' });
    const service = build(update);

    await expect(service.updateProfile('u1', { email: 'taken@example.com' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
