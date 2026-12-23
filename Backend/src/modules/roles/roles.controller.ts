import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  RoleDto,
  RolePermissionsDto,
  RoleStatusDto,
  UpdateRoleDto,
} from './dto/role.dto.js';
import { RolesService } from './roles.service.js';
@ApiTags('Roles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard)
@Controller('roles')
export class RolesController {
  constructor(private s: RolesService) {}
  @RequirePermissions('roles.view') @Get() list(@CurrentBusiness() b: string) {
    return this.s.list(b);
  }
  @RequirePermissions('roles.view') @Get(':id') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.s.get(b, i);
  }
  @RequirePermissions('roles.view') @Get(':id/permissions') getPermissions(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.s.getPermissions(b, i);
  }
  @RequirePermissions('roles.manage') @Post() create(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Body() d: RoleDto,
  ) {
    return this.s.create(u.sub, b, d, u.branchId);
  }
  @RequirePermissions('roles.manage') @Put(':id') update(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: RoleDto,
  ) {
    return this.s.update(u.sub, b, i, d, u.branchId);
  }
  @RequirePermissions('roles.manage') @Patch(':id') patch(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: UpdateRoleDto,
  ) {
    return this.s.patch(u.sub, b, i, d);
  }
  @RequirePermissions('roles.manage') @Patch(':id/status') status(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: RoleStatusDto,
  ) {
    return this.s.status(u.sub, b, i, d.isActive);
  }
  @RequirePermissions('roles.manage') @Put(':id/permissions') permissions(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: RolePermissionsDto,
  ) {
    return this.s.setPermissions(u.sub, b, i, d.permissionIds, u.branchId);
  }
}
