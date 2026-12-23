import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { SuppliersController } from './suppliers.controller.js';
import { SuppliersService } from './suppliers.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([BusinessUser, Subscription]), NumberSequencesModule],
  controllers: [SuppliersController],
  providers: [
    SuppliersService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
    PlanFeatureGuard,
  ],
  exports: [SuppliersService],
})
export class SuppliersModule {}
