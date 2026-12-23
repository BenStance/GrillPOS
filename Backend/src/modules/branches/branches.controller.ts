import {
  Body,
  Controller,
  Delete,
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
import {
  BranchQueryDto,
  BranchStatusDto,
  CreateBranchDto,
  UpdateBranchDto,
} from './dto/branch.dto.js';
import { BranchesService } from './branches.service.js';
@ApiTags('Branches')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard)
@Controller('branches')
export class BranchesController {
  constructor(private s: BranchesService) {}
  @RequirePermissions('branches.manage') @Post() create(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Body() d: CreateBranchDto,
  ) {
    return this.s.create(u.sub, b, d);
  }
  @Get() list(@CurrentBusiness() b: string, @Query() q: BranchQueryDto) {
    return this.s.list(b, q);
  }
  @Get(':id') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.get(b, id);
  }
  @RequirePermissions('branches.manage') @Put(':id') update(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: UpdateBranchDto,
  ) {
    return this.s.update(u.sub, b, id, d);
  }
  @RequirePermissions('branches.manage') @Patch(':id/status') status(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: BranchStatusDto,
  ) {
    return this.s.status(u.sub, b, id, d.status);
  }
  @RequirePermissions('branches.manage') @Post(':id/set-main') main(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.setMain(u.sub, b, id);
  }
  @RequirePermissions('branches.manage') @Delete(':id') remove(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.remove(b, id);
  }
}
