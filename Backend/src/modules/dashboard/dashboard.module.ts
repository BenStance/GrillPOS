import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { BusinessDashboardService } from './business-dashboard.service.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardSupportService } from './dashboard-support.service.js';
import { PlatformDashboardController } from './platform-dashboard.controller.js';
import { PlatformDashboardService } from './platform-dashboard.service.js';
import { OwnerDashboardController } from './owner-dashboard.controller.js';
import { BusinessOwnerGuard } from '../../common/guards/business-owner.guard.js';

@Module({
  imports: [TypeOrmModule.forFeature([BusinessUser, Subscription])],
  controllers: [
    DashboardController,
    OwnerDashboardController,
    PlatformDashboardController,
  ],
  providers: [DashboardSupportService, BusinessDashboardService, PlatformDashboardService, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard, PlatformAdminGuard, BusinessOwnerGuard],
})
export class DashboardModule {}
