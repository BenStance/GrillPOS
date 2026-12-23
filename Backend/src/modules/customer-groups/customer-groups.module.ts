import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { CustomerGroupsController } from './customer-groups.controller.js';
import { CustomerGroupsService } from './customer-groups.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([BusinessUser, Subscription]), NumberSequencesModule],
  controllers: [CustomerGroupsController],
  providers: [
    CustomerGroupsService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
  ],
})
export class CustomerGroupsModule {}
