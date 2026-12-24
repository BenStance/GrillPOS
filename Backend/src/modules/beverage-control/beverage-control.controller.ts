import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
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
import { CurrentBranch } from '../../common/decorators/current-branch.decorator.js';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { BeverageControlService } from './beverage-control.service.js';
@ApiTags('Beverage Control')
@ApiBearerAuth()
@RequiresPlanFeature('beverage_control')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  BranchAccessGuard,
  PermissionsGuard,
  PlanFeatureGuard,
)
@Controller()
export class BeverageControlController {
  constructor(private s: BeverageControlService) {}
  private branch(x: string | null) {
    if (!x) throw new Error('Branch context required');
    return x;
  }
  @Get('beverage-configs') @Permissions('beverage_control.view') configs(
    @CurrentBusiness() b: string,
  ) {
    return this.s.configs(b);
  }
  @Post('beverage-configs') @Permissions('beverage_control.manage') create(
    @CurrentBusiness() b: string,
    @Body() d: any,
  ) {
    return this.s.saveConfig(b, d);
  }
  @Get('beverage-configs/:id') @Permissions('beverage_control.view') config(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.config(b, id);
  }
  @Put('beverage-configs/:id') @Permissions('beverage_control.manage') edit(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.saveConfig(b, d, id);
  }
  @Patch('beverage-configs/:id/status')
  @Permissions('beverage_control.manage')
  status(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.status(b, id, d.isActive === true);
  }
  @Get('beverage-products/:productId/pour-sizes')
  @Permissions('beverage_control.view')
  pours(
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
  ) {
    return this.s.pourSizes(b, p);
  }
  @Post('beverage-products/:productId/pour-sizes')
  @Permissions('beverage_control.manage')
  createPour(
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
    @Body() d: any,
  ) {
    return this.s.createPour(b, p, d);
  }
  @Put('beverage-products/:productId/pour-sizes/:id')
  @Permissions('beverage_control.manage')
  editPour(
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.updatePour(b, p, id, d);
  }
  @Patch('beverage-products/:productId/pour-sizes/:id/status')
  @Permissions('beverage_control.manage')
  pourStatus(
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.pourStatus(b, p, id, d.isActive === true);
  }
  @Get('beverage/open-containers')
  @Permissions('beverage_control.view')
  openList(@CurrentBusiness() b: string, @CurrentBranch() br: string | null) {
    return this.s.listOpen(b, br);
  }
  @Get('beverage/stock') @Permissions('beverage_control.view') stock(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
  ) {
    return this.s.stock(b, this.branch(br));
  }
  @Get('beverage/measurements')
  @Permissions('beverage_control.view')
  measurements(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
  ) {
    return this.s.measurements(b, this.branch(br));
  }
  @Post('beverage/open-containers/:id/usage')
  @Permissions('beverage_control.consume')
  usage(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.recordUsage(b, this.branch(br), u, id, d);
  }
  @Post('beverage/open-containers') @Permissions('beverage_control.open') open(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Body() d: any,
  ) {
    return this.s.open(b, this.branch(br), u, d);
  }
  @Get('beverage/open-containers/:id')
  @Permissions('beverage_control.view')
  openOne(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.getOpen(b, id);
  }
  @Post('beverage/open-containers/:id/measure')
  @Permissions('beverage_control.measure')
  measure(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.measure(b, this.branch(br), u, id, d);
  }
  @Post('beverage/open-containers/:id/close')
  @Permissions('beverage_control.close')
  close(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.close(b, this.branch(br), u, id, d);
  }
  @Get('beverage/consumption')
  @Permissions('beverage_control.view')
  consumption(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
  ) {
    return this.s.consumption(b, br);
  }
  @Get('beverage/products/:productId/expected-balance')
  @Permissions('beverage_control.view')
  expected(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Param('productId', ParseUUIDPipe) p: string,
    @Query('stockLocationId') location: string,
  ) {
    return this.s.expected(b, this.branch(br), p, location);
  }
}
