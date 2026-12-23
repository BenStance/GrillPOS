import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBranch } from '../../common/decorators/current-branch.decorator.js';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { UpdateSettingsDto } from './dto/settings.dto.js';
import { SettingsService } from './settings.service.js';
@ApiTags('Settings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard)
@Controller()
export class SettingsController {
  constructor(private s: SettingsService) {}
  @RequirePermissions('settings.view') @Get('settings') get(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
  ) {
    return this.s.resolved(b, br);
  }
  @RequirePermissions('settings.manage') @Put('settings/business') business(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Body() d: UpdateSettingsDto,
  ) {
    return this.s.updateBusiness(u.sub, b, d.settings);
  }
  @RequirePermissions('settings.manage')
  @Put('settings/branch/:branchId')
  branch(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('branchId', ParseUUIDPipe) br: string,
    @Body() d: UpdateSettingsDto,
  ) {
    return this.s.updateBranch(u.sub, b, br, d.settings);
  }
  @RequirePermissions('settings.view') @Get('currencies') currencies() {
    return this.s.listCurrencies();
  }
}
