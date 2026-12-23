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
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { UsersService } from './users.service.js';
import {
  BranchesDto,
  RolesDto,
  StatusDto,
  UpdateUserDto,
  UserQueryDto,
} from './dto/user-access.dto.js';
import { InviteMemberDto } from '../businesses/dto/business.dto.js';
import { BusinessesService } from '../businesses/businesses.service.js';
@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard)
@Controller('users')
export class UsersController {
  constructor(
    private s: UsersService,
    private businesses: BusinessesService,
  ) {}
  @RequirePermissions('users.view') @Get() list(
    @CurrentBusiness() b: string,
    @Query() q: UserQueryDto,
  ) {
    return this.s.list(b, q);
  }
  @RequirePermissions('users.invite') @Post() async create(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Body() d: InviteMemberDto,
  ) {
    const membership = await this.businesses.invite(u, b, d);
    return this.s.get(b, membership.userId);
  }
  @RequirePermissions('users.view') @Get(':id') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.s.get(b, i);
  }
  @RequirePermissions('users.manage') @Put(':id') update(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: UpdateUserDto,
  ) {
    return this.s.update(u, b, i, d);
  }
  @RequirePermissions('users.invite') @Post(':id/resend-activation') resend(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.businesses.resendActivation(u, b, i);
  }
  @RequirePermissions('users.deactivate') @Patch(':id/status') status(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: StatusDto,
  ) {
    return this.s.status(u, b, i, d.isActive);
  }
  @RequirePermissions('users.assign_branches') @Put(':id/branches') branches(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: BranchesDto,
  ) {
    return this.s.branches(u, b, i, d.branchIds, d.defaultBranchId);
  }
  @RequirePermissions('users.view') @Get(':id/branches') getBranches(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.s.getBranches(b, i);
  }
  @RequirePermissions('roles.assign') @Put(':id/roles') roles(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: RolesDto,
  ) {
    return this.s.roles(u, b, i, d.assignments);
  }
  @RequirePermissions('users.view') @Get(':id/roles') getRoles(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.s.getRoles(b, i);
  }
}
