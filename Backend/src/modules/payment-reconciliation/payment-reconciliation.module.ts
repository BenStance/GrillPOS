import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { Branch } from '../branches/entities/branch.entity.js';
import { AuditModule } from '../audit/audit.module.js';
import { ApprovalsModule } from '../approvals/approvals.module.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { AccountingModule } from '../accounting/accounting.module.js';
import { PaymentReconciliationController } from './payment-reconciliation.controller.js';
import { PaymentReconciliationService } from './payment-reconciliation.service.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
@Module({ imports:[TypeOrmModule.forFeature([BusinessUser,Subscription,Branch]),AuditModule,ApprovalsModule,NumberSequencesModule,AccountingModule], controllers:[PaymentReconciliationController], providers:[PaymentReconciliationService,TenantGuard,SubscriptionGuard,BranchAccessGuard,PermissionsGuard] })
export class PaymentReconciliationModule {}
