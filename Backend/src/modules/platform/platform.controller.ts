import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  PlatformBroadcastDto,
  PlatformAuditQueryDto,
  PlatformUsersQueryDto,
  PlatformUserStatusDto,
  PlatformUserUpdateDto,
  PlatformRolePermissionsDto,
  PlatformRoleUpdateDto,
} from './dto/platform.dto.js';
import { PlatformService } from './platform.service.js';

@ApiTags('Platform Administration')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@Controller('platform')
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  @Get('dashboard')
  @Permissions('platform.dashboard.view')
  dashboard() {
    return this.platform.dashboard();
  }

  @Get('users')
  @Permissions('platform.users.view')
  users(@Query() query: PlatformUsersQueryDto) {
    return this.platform.users(query);
  }

  @Get('users/:id')
  @Permissions('platform.users.view')
  user(@Param('id', ParseUUIDPipe) id: string) {
    return this.platform.user(id);
  }

  @Put('users/:id')
  @Permissions('platform.users.manage')
  updateUser(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlatformUserUpdateDto,
  ) {
    return this.platform.updateUser(actor.sub, id, dto);
  }

  @Patch('users/:id/status')
  @Permissions('platform.users.manage')
  userStatus(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlatformUserStatusDto,
  ) {
    return this.platform.setUserStatus(actor.sub, id, dto.isActive);
  }

  @Post('notifications/broadcast')
  @Permissions('platform.notifications.broadcast')
  broadcast(@CurrentUser() actor: AuthUser, @Body() dto: PlatformBroadcastDto) {
    return this.platform.broadcast(actor.sub, dto);
  }

  @Get('roles')
  @Permissions('platform.roles.view')
  roles() { return this.platform.roles(); }

  @Get('roles/:id')
  @Permissions('platform.roles.view')
  role(@Param('id', ParseUUIDPipe) id: string) { return this.platform.role(id); }

  @Patch('roles/:id')
  @Permissions('platform.roles.manage')
  updateRole(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlatformRoleUpdateDto,
  ) {
    return this.platform.updateRole(actor.sub, id, dto);
  }

  @Put('roles/:id/permissions')
  @Permissions('platform.roles.manage')
  setRolePermissions(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlatformRolePermissionsDto,
  ) {
    return this.platform.setRolePermissions(actor.sub, id, dto.permissionIds);
  }

  @Get('permissions')
  @Permissions('platform.permissions.view')
  permissions() { return this.platform.permissions(); }

  @Get('audit-logs')
  @Permissions('platform.audit.view')
  auditLogs(@Query() query: PlatformAuditQueryDto) { return this.platform.auditLogs(query); }

  @Get('audit-logs/:id')
  @Permissions('platform.audit.view')
  auditLog(@Param('id', ParseUUIDPipe) id: string) { return this.platform.auditLog(id); }
}
