import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { BusinessesModule } from '../businesses/businesses.module.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
@Module({
  imports: [
    TypeOrmModule.forFeature([BusinessUser, Subscription]),
    BusinessesModule,
  ],
  controllers: [UsersController],
  providers: [UsersService, TenantGuard, SubscriptionGuard, PermissionsGuard],
})
export class UsersModule {}
