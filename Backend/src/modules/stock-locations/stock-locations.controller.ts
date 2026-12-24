import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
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
import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  CreateStockLocationDto,
  LocationStatusDto,
  StockLocationQueryDto,
  UpdateStockLocationDto,
} from './dto/stock-location.dto.js';
import { StockLocationsService } from './stock-locations.service.js';
@ApiTags('Stock Locations')
@ApiBearerAuth()
@RequiresPlanFeature('inventory')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PlanFeatureGuard, PermissionsGuard)
@Controller()
export class StockLocationsController {
  constructor(private service: StockLocationsService) {}
  @UseGuards(BranchAccessGuard)
  @Permissions('stock_locations.manage')
  @Post('branches/:branchId/stock-locations')
  create(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('branchId', ParseUUIDPipe) branch: string,
    @Body() d: CreateStockLocationDto,
  ) {
    return this.service.create(u.sub, b, branch, d);
  }
  @Permissions('stock_locations.view')
  @UseGuards(BranchAccessGuard) @Get('branches/:branchId/stock-locations') list(
    @CurrentBusiness() b: string,
    @Param('branchId', ParseUUIDPipe) branch: string,
    @Query() q: StockLocationQueryDto,
  ) {
    return this.service.list(b, branch, q);
  }
  @Permissions('stock_locations.view')
  @Get('stock-locations/:id') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.get(b, id);
  }
  @Permissions('stock_locations.manage')
  @Put('stock-locations/:id') update(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: UpdateStockLocationDto,
  ) {
    return this.service.update(u.sub, b, id, d);
  }
  @Permissions('stock_locations.manage')
  @Patch('stock-locations/:id/status') status(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: LocationStatusDto,
  ) {
    return this.service.setStatus(u.sub, b, id, d.status);
  }
  @Permissions('stock_locations.manage')
  @Post('stock-locations/:id/set-default') setDefault(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.setDefault(u.sub, b, id);
  }
  @Permissions('stock_locations.manage')
  @Delete('stock-locations/:id') remove(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(b, id);
  }
}
