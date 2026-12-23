import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { Branch } from '../branches/entities/branch.entity.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { ApprovalsModule } from '../approvals/approvals.module.js';
import { AccountingModule } from '../accounting/accounting.module.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
import { ControlledConsumptionService } from './controlled-consumption.service.js';
import { ControlledConsumptionController } from './controlled-consumption.controller.js';
@Module({
  imports: [
    TypeOrmModule.forFeature([BusinessUser, Subscription, Branch]),
    InventoryModule,
    AuditModule,
    ApprovalsModule,
    AccountingModule,
    NumberSequencesModule,
  ],
  controllers: [ControlledConsumptionController],
  providers: [
    ControlledConsumptionService,
    TenantGuard,
    SubscriptionGuard,
    BranchAccessGuard,
    PermissionsGuard,
  ],
})
export class ControlledConsumptionModule {}
