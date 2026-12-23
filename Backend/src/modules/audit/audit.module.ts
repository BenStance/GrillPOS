import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditService } from './audit.service.js';
import { AuditSanitizerService } from './audit-sanitizer.service.js';
import { AuditController } from './audit.controller.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { AuditLog } from './entities/audit-log.entity.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([AuditLog, BusinessUser, Subscription])],
  controllers: [AuditController],
  providers: [
    AuditService,
    AuditSanitizerService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
    PlanFeatureGuard,
  ],
  exports: [AuditService, AuditSanitizerService, PlanFeatureGuard],
})
export class AuditModule {}
