import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PLAN_FEATURE_KEY } from '../decorators/requires-plan-feature.decorator.js';
import type { AuthUser } from '../interfaces/auth-user.interface.js';
import {
  Subscription,
  SubscriptionStatus,
} from '../../modules/subscriptions/entities/subscription.entities.js';

@Injectable()
export class PlanFeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(Subscription)
    private readonly subscriptions: Repository<Subscription>,
  ) {}
  async canActivate(context: ExecutionContext) {
    const feature = this.reflector.getAllAndOverride<string>(PLAN_FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!feature) return true;
    const user = context.switchToHttp().getRequest<{ user: AuthUser }>().user;
    if (!user.businessId)
      throw new ForbiddenException('Business context required');
    const current = await this.subscriptions.findOne({
      where: { businessId: user.businessId },
      relations: { plan: true },
      order: { createdAt: 'DESC' },
    });
    const active =
      current?.status === SubscriptionStatus.TRIAL_ACTIVE ||
      current?.status === SubscriptionStatus.ACTIVE;
    if (!active || current?.plan.features?.[feature] !== true)
      throw new ForbiddenException(
        'The current subscription does not include this feature',
      );
    return true;
  }
}
