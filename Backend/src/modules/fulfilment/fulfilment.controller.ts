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
  CancelTicketDto,
  TicketLineStatusDto,
  TicketQueryDto,
} from './fulfilment.dto.js';
import { FulfilmentService } from './fulfilment.service.js';
@ApiTags('Fulfilment')
@ApiBearerAuth()
@RequiresPlanFeature('kitchen_bar_fulfilment')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller('fulfilment')
export class FulfilmentController {
  constructor(private s: FulfilmentService) {}
  private branch(x: string | null) {
    if (!x) throw new Error('Branch context required');
    return x;
  }
  @Get('tickets') @Permissions('fulfilment.tickets.view') async list(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Query() q: TicketQueryDto,
  ) {
    const station = await this.s.stationScope(u);
    return this.s.list(b, this.branch(br), { ...q, station: station ?? q.station });
  }
  @Get('tickets/:id') @Permissions('fulfilment.tickets.view') async get(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertTicketScope(u, id);
    return this.s.get(b, id);
  }
  @Post('tickets/:id/accept') @Permissions('fulfilment.tickets.accept') async accept(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertTicketScope(u, id);
    return this.s.transition(b, id, u.sub, 'ACCEPTED');
  }
  @Post('tickets/:id/start') @Permissions('fulfilment.tickets.prepare') async start(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertTicketScope(u, id);
    return this.s.transition(b, id, u.sub, 'PREPARING');
  }
  @Post('tickets/:id/ready') @Permissions('fulfilment.tickets.prepare') async ready(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertTicketScope(u, id);
    return this.s.transition(b, id, u.sub, 'READY');
  }
  @Post('tickets/:id/complete')
  @Permissions('fulfilment.tickets.complete')
  async complete(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertTicketScope(u, id);
    return this.s.transition(b, id, u.sub, 'COMPLETED');
  }
  @Patch('ticket-lines/:id/status')
  @Permissions('fulfilment.tickets.prepare')
  async line(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: TicketLineStatusDto,
  ) {
    await this.s.assertTicketScope(u, id, true);
    return this.s.line(b, id, d.status);
  }
  @Post('tickets/:id/cancel') @Permissions('fulfilment.tickets.cancel') async cancel(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: CancelTicketDto,
  ) {
    await this.s.assertTicketScope(u, id);
    return this.s.cancel(b, id, u.sub, d.reason);
  }
}
