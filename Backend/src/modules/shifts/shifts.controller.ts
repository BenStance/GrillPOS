import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import {
  Body,
  BadRequestException,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBranch } from '../../common/decorators/current-branch.decorator.js';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  CashMovementDto,
  CloseShiftDto,
  OpenShiftDto,
  ShiftQueryDto,
  ShiftPaymentsQueryDto,
} from './shifts.dto.js';
import { ShiftsService } from './shifts.service.js';
@ApiTags('Cashier Shifts')
@ApiBearerAuth()
@RequiresPlanFeature('shifts')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller('shifts')
export class ShiftsController {
  constructor(private s: ShiftsService) {}
  private branch(v: string | null) {
    if (!v) throw new BadRequestException('Branch context required');
    return v;
  }
  @Post('open') @Permissions('shifts.open') open(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Body() d: OpenShiftDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.s.open(
      b,
      this.branch(br),
      u.sub,
      d.openingFloat,
      idempotencyKey,
    );
  }
  @Get('current') @Permissions('shifts.view_own') current(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
  ) {
    return this.s.current(b, this.branch(br), u.sub);
  }
  @Get() @Permissions('shifts.view_all') list(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ShiftQueryDto,
  ) {
    return this.s.list(b, this.branch(br), q);
  }
  @Get(':id') get(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.get(b, this.branch(br), u, id);
  }
  @Get(':id/cash-movements') movements(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.movements(b, this.branch(br), u, id);
  }
  @Get(':id/payments') payments(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: ShiftPaymentsQueryDto,
  ) {
    return this.s.payments(b, this.branch(br), u, id, q);
  }
  @Post(':id/cash-movements')
  @Permissions('shifts.cash_movements.create')
  movement(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: CashMovementDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.s.movement(
      b,
      this.branch(br),
      u,
      id,
      d,
      idempotencyKey,
    );
  }
  @Post(':id/closing-preview') preview(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.preview(b, this.branch(br), u, id);
  }
  @Post(':id/close') close(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: CloseShiftDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.s.close(
      b,
      this.branch(br),
      u,
      id,
      d,
      idempotencyKey,
    );
  }
}
