import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { InventoryController } from './inventory.controller.js';
import { InventoryPostingService } from './inventory-posting.service.js';
import { InventoryDocumentsController } from './inventory-documents.controller.js';
import { InventoryDocumentsService } from './inventory-documents.service.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { AccountingModule } from '../accounting/accounting.module.js';
import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
@Module({
  imports: [
    TypeOrmModule.forFeature([BusinessUser, Subscription]),
    NumberSequencesModule,
    AccountingModule,
  ],
  controllers: [InventoryController, InventoryDocumentsController],
  providers: [
    InventoryPostingService,
    InventoryDocumentsService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
    BranchAccessGuard,
  ],
  exports: [InventoryPostingService],
})
export class InventoryModule {}
