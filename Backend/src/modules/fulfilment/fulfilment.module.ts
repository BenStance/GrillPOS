import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { FulfilmentController } from './fulfilment.controller.js';
import { FulfilmentService } from './fulfilment.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([BusinessUser, Subscription])],
  controllers: [FulfilmentController],
  providers: [
    FulfilmentService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
  ],
})
export class FulfilmentModule {}
