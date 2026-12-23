import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { PermissionsService } from './permissions.service.js';
@ApiTags('Permissions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@Controller('permissions')
export class PermissionsController {
  constructor(private s: PermissionsService) {}
  @RequirePermissions('permissions.view') @Get() list() {
    return this.s.list();
  }
  @RequirePermissions('permissions.view') @Get('grouped') grouped() {
    return this.s.grouped();
  }
}
