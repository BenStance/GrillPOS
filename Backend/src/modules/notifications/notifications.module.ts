import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { EmailModule } from '../email/email.module.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import {
  NotificationsController,
  PlatformNotificationsController,
} from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([BusinessUser, Subscription]),
    EmailModule,
  ],
  controllers: [NotificationsController, PlatformNotificationsController],
  providers: [
    NotificationsService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
    PlatformAdminGuard,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
