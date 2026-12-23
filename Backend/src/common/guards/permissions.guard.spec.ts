import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard.js';
describe('PermissionsGuard', () => {
  it('allows a tenant user with every required permission', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['products.manage']),
    } as unknown as Reflector;
    const context = {
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({
        getRequest: () => ({
          user: {
            businessId: 'tenant-a',
            membershipId: 'member-a',
            permissions: ['products.manage'],
          },
        }),
      }),
    } as unknown as ExecutionContext;
    await expect(
      new PermissionsGuard(reflector).canActivate(context),
    ).resolves.toBe(true);
  });
  it('rejects missing permissions', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['products.manage']),
    } as unknown as Reflector;
    const context = {
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({
        getRequest: () => ({
          user: {
            businessId: 'tenant-b',
            membershipId: 'member-b',
            permissions: [],
          },
        }),
      }),
    } as unknown as ExecutionContext;
    await expect(
      new PermissionsGuard(reflector).canActivate(context),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('does not let a platform role bypass tenant permissions', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['products.manage']),
    } as unknown as Reflector;
    const context = {
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({
        getRequest: () => ({
          user: {
            platformRole: 'PLATFORM_ADMIN',
            businessId: null,
            membershipId: null,
            permissions: [],
          },
        }),
      }),
    } as unknown as ExecutionContext;
    await expect(
      new PermissionsGuard(reflector).canActivate(context),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
