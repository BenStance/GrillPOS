import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { Branch } from '../branches/entities/branch.entity.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import {
  BranchSetting,
  BusinessSetting,
  Currency,
} from './entities/settings.entities.js';
import { SettingsController } from './settings.controller.js';
import { SettingsService } from './settings.service.js';
@Module({
  imports: [
    TypeOrmModule.forFeature([
      BusinessSetting,
      BranchSetting,
      Currency,
      Branch,
      BusinessUser,
      Subscription,
    ]),
  ],
  controllers: [SettingsController],
  providers: [
    SettingsService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
  ],
  exports: [SettingsService, TypeOrmModule],
})
export class SettingsModule {}
