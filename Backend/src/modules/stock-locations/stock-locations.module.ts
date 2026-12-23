import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { Branch } from '../branches/entities/branch.entity.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { StockLocation } from './entities/stock-location.entity.js';
import { StockLocationsController } from './stock-locations.controller.js';
import { StockLocationsService } from './stock-locations.service.js';
@Module({
  imports: [
    NumberSequencesModule,
    TypeOrmModule.forFeature([
      StockLocation,
      Branch,
      BusinessUser,
      Subscription,
    ]),
  ],
  controllers: [StockLocationsController],
  providers: [
    StockLocationsService,
    TenantGuard,
    SubscriptionGuard,
    BranchAccessGuard,
  ],
  exports: [StockLocationsService, TypeOrmModule],
})
export class StockLocationsModule {}
