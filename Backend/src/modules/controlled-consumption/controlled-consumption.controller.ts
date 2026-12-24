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
  Query,
  Put,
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
import { ControlledConsumptionService } from './controlled-consumption.service.js';
@ApiTags('Controlled Consumption')
@ApiBearerAuth()
@RequiresPlanFeature('loss_control')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  BranchAccessGuard,
  PermissionsGuard, PlanFeatureGuard,)
@Controller()
export class ControlledConsumptionController {
  constructor(private s: ControlledConsumptionService) {}
  private branch(x: string | null) {
    if (!x) throw new Error('Branch context required');
    return x;
  }
  @Get('controlled-consumption-reasons')
  @Permissions('controlled_consumption.view')
  reasons(
    @CurrentBusiness() b: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.s.reasons(b, includeInactive === 'true');
  }
  @Post('controlled-consumption-reasons')
  @Permissions('controlled_consumption_reasons.manage')
  reason(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: any,
  ) {
    return this.s.createReason(b, u, d);
  }
  @Put('controlled-consumption-reasons/:id')
  @Permissions('controlled_consumption_reasons.manage')
  editReason(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.updateReason(b, id, d);
  }
  @Patch('controlled-consumption-reasons/:id/status')
  @Permissions('controlled_consumption_reasons.manage')
  reasonStatus(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.status(b, id, d.isActive === true);
  }
  @Get('controlled-consumptions')
  @Permissions('controlled_consumption.view')
  list(@CurrentBusiness() b: string, @CurrentBranch() br: string | null) {
    return this.s.list(b, br);
  }
  @Post('controlled-consumptions')
  @Permissions('controlled_consumption.create')
  create(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Body() d: any,
  ) {
    return this.s.create(b, this.branch(br), u, d);
  }
  @Get('controlled-consumptions/:id')
  @Permissions('controlled_consumption.view')
  get(@CurrentBusiness() b: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.s.detail(b, id);
  }
  @Put('controlled-consumptions/:id')
  @Permissions('controlled_consumption.create')
  update(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.update(b, id, d);
  }
  @Post('controlled-consumptions/:id/submit-for-approval')
  @Permissions('controlled_consumption.submit')
  submit(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.submit(b, this.branch(br), u, id);
  }
  @Post('controlled-consumptions/:id/post')
  @Permissions('controlled_consumption.post')
  post(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.post(b, this.branch(br), u, id);
  }
  @Post('controlled-consumptions/:id/cancel')
  @Permissions('controlled_consumption.cancel')
  cancel(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.cancel(b, u, id);
  }
}
