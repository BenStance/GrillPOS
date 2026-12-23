import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { PurchasingController } from './purchasing.controller.js';
import { PurchasingService } from './purchasing.service.js';
import { AccountingModule } from '../accounting/accounting.module.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
@Module({
  imports: [
    InventoryModule,
    AccountingModule,
    NumberSequencesModule,
    TypeOrmModule.forFeature([BusinessUser, Subscription]),
  ],
  controllers: [PurchasingController],
  providers: [
    PurchasingService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
    PlanFeatureGuard,
  ],
})
export class PurchasingModule {}
