import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { MenusController } from './menus.controller.js';
import { MenusService } from './menus.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([BusinessUser, Subscription]), NumberSequencesModule],
  controllers: [MenusController],
  providers: [MenusService, TenantGuard, SubscriptionGuard, PermissionsGuard],
})
export class MenusModule {}
