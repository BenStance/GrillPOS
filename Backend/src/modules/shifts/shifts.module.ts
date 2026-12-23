import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { ShiftsController } from './shifts.controller.js';
import { ShiftsService } from './shifts.service.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { AccountingModule } from '../accounting/accounting.module.js';
@Module({
  imports: [TypeOrmModule.forFeature([BusinessUser, Subscription]), NumberSequencesModule, AccountingModule],
  controllers: [ShiftsController],
  providers: [ShiftsService, TenantGuard, SubscriptionGuard, PermissionsGuard],
  exports: [ShiftsService],
})
export class ShiftsModule {}
