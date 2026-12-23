import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { AuditModule } from '../audit/audit.module.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import {
  Subscription,
  SubscriptionPayment,
  SubscriptionPlan,
} from './entities/subscription.entities.js';
import { PlatformBankAccount } from './entities/platform-bank-account.entity.js';
import { SubscriptionPaymentSubmission } from './entities/subscription-payment-submission.entity.js';
import {
  PlansController,
  PlatformBankAccountsController,
  PlatformSubscriptionPaymentsController,
  PlatformTrialsController,
  SubscriptionsController,
} from './subscriptions.controller.js';
import { SubscriptionsService } from './subscriptions.service.js';
@Module({
  imports: [
    AuditModule,
    TypeOrmModule.forFeature([
      SubscriptionPlan,
      Subscription,
      SubscriptionPayment,
      BusinessUser,
      PlatformBankAccount,
      SubscriptionPaymentSubmission,
    ]),
  ],
  controllers: [
    PlansController,
    SubscriptionsController,
    PlatformSubscriptionPaymentsController,
    PlatformTrialsController,
    PlatformBankAccountsController,
  ],
  providers: [SubscriptionsService, TenantGuard],
  exports: [SubscriptionsService, TypeOrmModule],
})
export class SubscriptionsModule {}
