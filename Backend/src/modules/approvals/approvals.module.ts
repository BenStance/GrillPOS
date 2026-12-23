import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { AuditModule } from '../audit/audit.module.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { Branch } from '../branches/entities/branch.entity.js'; import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
import { ApprovalsService } from './approvals.service.js';
import { ApprovalsController } from './approvals.controller.js';
@Module({imports:[AuditModule,TypeOrmModule.forFeature([BusinessUser,Subscription,Branch])],controllers:[ApprovalsController],providers:[ApprovalsService,TenantGuard,SubscriptionGuard,BranchAccessGuard,PermissionsGuard],exports:[ApprovalsService]})
export class ApprovalsModule {}
