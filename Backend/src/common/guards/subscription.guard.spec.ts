import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { DataSource, Repository } from 'typeorm';
import { SubscriptionGuard } from './subscription.guard.js';
import {
  SubscriptionStatus,
  type Subscription,
} from '../../modules/subscriptions/entities/subscription.entities.js';
const context = {
  switchToHttp: () => ({
    getRequest: () => ({
      user: { businessId: '00000000-0000-0000-0000-000000000001' },
    }),
  }),
} as unknown as ExecutionContext;
describe('SubscriptionGuard', () => {
  const db = {
    query: jest.fn().mockResolvedValue([{ status: 'APPROVED' }]),
  } as unknown as DataSource;
  it.each([SubscriptionStatus.TRIAL_ACTIVE, SubscriptionStatus.ACTIVE])(
    'allows %s before expiry',
    async (status) => {
      const repo = {
        findOne: jest.fn().mockResolvedValue({
          status,
          expiresAt: new Date(Date.now() + 60000),
          trialEndsAt: new Date(Date.now() + 60000),
        }),
        update: jest.fn(),
      } as unknown as Repository<Subscription>;
      await expect(
        new SubscriptionGuard(repo, db).canActivate(context),
      ).resolves.toBe(true);
    },
  );
  it('blocks an expired trial even when a legacy grace date exists', async () => {
    const repo = {
      findOne: jest.fn().mockResolvedValue({
        status: SubscriptionStatus.TRIAL_EXPIRED,
        expiresAt: new Date(0),
        gracePeriodEndsAt: new Date(Date.now() + 60000),
      }),
    } as unknown as Repository<Subscription>;
    await expect(
      new SubscriptionGuard(repo, db).canActivate(context),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it.each([SubscriptionStatus.SUSPENDED, SubscriptionStatus.EXPIRED])(
    'blocks %s',
    async (status) => {
      const repo = {
        findOne: jest.fn().mockResolvedValue({
          status,
          expiresAt: new Date(Date.now() + 60000),
        }),
      } as unknown as Repository<Subscription>;
      await expect(
        new SubscriptionGuard(repo, db).canActivate(context),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );
});
