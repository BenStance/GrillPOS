import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  Subscription,
  SubscriptionStatus,
} from '../../modules/subscriptions/entities/subscription.entities.js';
import type { AuthUser } from '../interfaces/auth-user.interface.js';
@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(
    @InjectRepository(Subscription)
    private subscriptions: Repository<Subscription>,
    private db: DataSource,
  ) {}
  async canActivate(c: ExecutionContext) {
    const businessId = c.switchToHttp().getRequest<{ user: AuthUser }>()
      .user.businessId;
    if (!businessId) throw new ForbiddenException('Business context required');
    const [business] = await this.db.query(
      `SELECT status FROM businesses WHERE id=$1 AND deleted_at IS NULL`,
      [businessId],
    );
    if (!business || business.status !== 'APPROVED')
      throw new ForbiddenException(
        'Business approval does not permit operational access',
      );
    const s = await this.subscriptions.findOne({
      where: { businessId },
      order: { createdAt: 'DESC' },
    });
    const now = new Date();
    const allowed =
      !!s &&
      ((s.status === SubscriptionStatus.TRIAL_ACTIVE &&
        !!s.trialEndsAt &&
        s.trialEndsAt > now) ||
        (s.status === SubscriptionStatus.ACTIVE &&
          !!s.expiresAt &&
          s.expiresAt > now));
    if (
      s?.status === SubscriptionStatus.TRIAL_ACTIVE &&
      s.trialEndsAt &&
      s.trialEndsAt <= now
    )
      await this.subscriptions.update(s.id, {
        status: SubscriptionStatus.TRIAL_EXPIRED,
      });
    if (
      s?.status === SubscriptionStatus.ACTIVE &&
      s.expiresAt &&
      s.expiresAt <= now
    )
      await this.subscriptions.update(s.id, {
        status: SubscriptionStatus.EXPIRED,
      });
    if (!allowed)
      throw new ForbiddenException(
        'Subscription does not permit operational access',
      );
    return true;
  }
}
