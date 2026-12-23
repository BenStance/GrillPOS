import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { StockLocationsModule } from '../stock-locations/stock-locations.module.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { BranchesController } from './branches.controller.js';
import { BranchesService } from './branches.service.js';
import { Branch } from './entities/branch.entity.js';
@Module({
  imports: [
    TypeOrmModule.forFeature([Branch, BusinessUser, Subscription]),
    SubscriptionsModule,
    StockLocationsModule,
    NumberSequencesModule,
  ],
  controllers: [BranchesController],
  providers: [BranchesService, TenantGuard, SubscriptionGuard, PermissionsGuard],
  exports: [BranchesService, TypeOrmModule],
})
export class BranchesModule {}
