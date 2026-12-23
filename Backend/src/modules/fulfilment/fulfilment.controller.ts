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
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard)
@Controller('fulfilment')
export class FulfilmentController {
  constructor(private s: FulfilmentService) {}
  private branch(x: string | null) {
    if (!x) throw new Error('Branch context required');
    return x;
  }
  @Get('tickets') @Permissions('fulfilment.tickets.view') list(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: TicketQueryDto,
  ) {
    return this.s.list(b, this.branch(br), q);
  }
  @Get('tickets/:id') @Permissions('fulfilment.tickets.view') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.get(b, id);
  }
  @Post('tickets/:id/accept') @Permissions('fulfilment.tickets.accept') accept(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.transition(b, id, u.sub, 'ACCEPTED');
  }
  @Post('tickets/:id/start') @Permissions('fulfilment.tickets.prepare') start(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.transition(b, id, u.sub, 'PREPARING');
  }
  @Post('tickets/:id/ready') @Permissions('fulfilment.tickets.prepare') ready(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.transition(b, id, u.sub, 'READY');
  }
  @Post('tickets/:id/complete')
  @Permissions('fulfilment.tickets.complete')
  complete(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.transition(b, id, u.sub, 'COMPLETED');
  }
  @Patch('ticket-lines/:id/status')
  @Permissions('fulfilment.tickets.prepare')
  line(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: TicketLineStatusDto,
  ) {
    return this.s.line(b, id, d.status);
  }
  @Post('tickets/:id/cancel') @Permissions('fulfilment.tickets.cancel') cancel(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: CancelTicketDto,
  ) {
    return this.s.cancel(b, id, u.sub, d.reason);
  }
}
