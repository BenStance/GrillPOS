import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Permission } from './entities/permission.entity.js';
import { PermissionsController } from './permissions.controller.js';
import { PermissionsService } from './permissions.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([Permission, BusinessUser])],
  controllers: [PermissionsController],
  providers: [PermissionsService, PermissionsGuard, TenantGuard],
  exports: [PermissionsService, TypeOrmModule],
})
export class PermissionsModule {}
