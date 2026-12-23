import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { Role, RolePermission } from './entities/role.entities.js';
import { RolesController } from './roles.controller.js';
import { RolesService } from './roles.service.js';
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Role,
      RolePermission,
      Permission,
      BusinessUser,
      Subscription,
    ]),
  ],
  controllers: [RolesController],
  providers: [RolesService, TenantGuard, SubscriptionGuard, PermissionsGuard],
  exports: [RolesService, TypeOrmModule],
})
export class RolesModule {}
