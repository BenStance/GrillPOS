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
import { TaxRateDto, TaxStatusDto } from './dto/tax-rate.dto.js';
import { TaxRatesService } from './tax-rates.service.js';
@ApiTags('Tax Rates')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard)
@Controller('tax-rates')
export class TaxRatesController {
  constructor(private s: TaxRatesService) {}
  @RequirePermissions('taxes.view') @Get() list(@CurrentBusiness() b: string) {
    return this.s.list(b);
  }
  @RequirePermissions('taxes.view') @Get(':id') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.s.get(b, i);
  }
  @RequirePermissions('taxes.manage') @Post() create(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Body() d: TaxRateDto,
  ) {
    return this.s.save(u.sub, b, d);
  }
  @RequirePermissions('taxes.manage') @Put(':id') update(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: TaxRateDto,
  ) {
    return this.s.save(u.sub, b, d, i);
  }
  @RequirePermissions('taxes.manage') @Patch(':id/status') status(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: TaxStatusDto,
  ) {
    return this.s.status(b, i, d.isActive);
  }
  @RequirePermissions('taxes.manage') @Post(':id/set-default') default(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.s.setDefault(u.sub, b, i);
  }
}
