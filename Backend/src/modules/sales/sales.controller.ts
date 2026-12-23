import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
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
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  DiscountDto,
  OpenTabDto,
  OrderDto,
  OrderLineDto,
  PaymentDto,
  ReversePaymentDto,
  SalesQueryDto,
  TransferTableDto,
  TransferWaiterDto,
  UpdateOrderLineDto,
  UpdateTabDto,
  VoidDto,
} from './sales.dto.js';
import { SalesService } from './sales.service.js';
@ApiTags('Sales and POS')
@ApiBearerAuth()
@RequiresPlanFeature('sales_pos')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  PlanFeatureGuard,
  PermissionsGuard,
)
@Controller('sales')
export class SalesController {
  constructor(private s: SalesService) {}
  private branch(x: string | null) {
    if (!x) throw new Error('Branch context required');
    return x;
  }
  @Get('tabs') @Permissions('sales.tabs.view') tabs(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: SalesQueryDto,
  ) {
    return this.s.list(b, this.branch(br), q);
  }
  @Post('tabs') @Permissions('sales.tabs.manage') open(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Body() d: OpenTabDto,
  ) {
    return this.s.openTab(b, this.branch(br), u.sub, d);
  }
  @Get('tabs/:id') @Permissions('sales.tabs.view') tab(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.tab(b, id, true);
  }
  @Put('tabs/:id') @Permissions('sales.tabs.manage') update(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: UpdateTabDto,
  ) {
    return this.s.updateTab(b, id, d);
  }
  @Post('tabs/:id/transfer-table') @Permissions('sales.tabs.manage') table(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: TransferTableDto,
  ) {
    return this.s.transferTable(b, id, d);
  }
  @Post('tabs/:id/transfer-waiter') @Permissions('sales.tabs.manage') waiter(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: TransferWaiterDto,
  ) {
    return this.s.transferWaiter(b, id, d);
  }
  @Post('tabs/:id/cancel') @Permissions('sales.tabs.manage') cancelTab(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.cancelTab(b, id);
  }
  @Post('tabs/:id/close') @Permissions('sales.tabs.manage') close(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.closeTab(b, id, u.sub);
  }
  @Post('tabs/:tabId/orders') @Permissions('sales.orders.create') order(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('tabId', ParseUUIDPipe) id: string,
    @Body() d: OrderDto,
  ) {
    return this.s.createOrder(b, id, u.sub, d.notes);
  }
  @Get('orders/:id') @Permissions('sales.orders.view') getOrder(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.order(b, id);
  }
  @Post('orders/:id/lines') @Permissions('sales.orders.create') line(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: OrderLineDto,
  ) {
    return this.s.addLine(b, id, d);
  }
  @Put('orders/:orderId/lines/:lineId')
  @Permissions('sales.orders.create')
  updateLine(
    @CurrentBusiness() b: string,
    @Param('orderId', ParseUUIDPipe) o: string,
    @Param('lineId', ParseUUIDPipe) id: string,
    @Body() d: UpdateOrderLineDto,
  ) {
    return this.s.updateLine(b, o, id, d);
  }
  @Delete('orders/:orderId/lines/:lineId')
  @Permissions('sales.orders.create')
  deleteLine(
    @CurrentBusiness() b: string,
    @Param('orderId', ParseUUIDPipe) o: string,
    @Param('lineId', ParseUUIDPipe) id: string,
  ) {
    return this.s.deleteLine(b, o, id);
  }
  @Post('orders/:id/confirm') @Permissions('sales.orders.confirm') confirm(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.confirm(b, id, u.sub);
  }
  @Post('orders/:id/send') @Permissions('sales.orders.send') send(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.send(b, id);
  }
  @Post('orders/:id/cancel') @Permissions('sales.orders.cancel') cancelOrder(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.cancelOrder(b, id);
  }
  @Post('order-lines/:id/void') @Permissions('sales.lines.void') void(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _d: VoidDto,
  ) {
    return this.s.voidLine(b, id);
  }
  @Post('tabs/:tabId/discounts') @Permissions('sales.discounts.apply') discount(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('tabId', ParseUUIDPipe) id: string,
    @Body() d: DiscountDto,
  ) {
    return this.s.discount(b, id, null, u.sub, d);
  }
  @Post('order-lines/:lineId/discounts')
  @Permissions('sales.discounts.apply')
  lineDiscount(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('lineId', ParseUUIDPipe) id: string,
    @Body() d: DiscountDto,
  ) {
    return this.s.lineDiscount(b, id, u.sub, d);
  }
  @Delete('discounts/:id') @Permissions('sales.discounts.apply') removeDiscount(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.removeDiscount(b, id);
  }
  @Get('tabs/:tabId/payments') @Permissions('sales.payments.view') payments(
    @CurrentBusiness() b: string,
    @Param('tabId', ParseUUIDPipe) id: string,
  ) {
    return this.s.payments(b, id);
  }
  @Post('tabs/:tabId/payments') @Permissions('sales.payments.create') pay(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('tabId', ParseUUIDPipe) id: string,
    @Body() d: PaymentDto,
  ) {
    return this.s.pay(b, this.branch(br), id, u.sub, d);
  }
  @Post('payments/:id/reverse') @Permissions('sales.payments.reverse') reverse(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: ReversePaymentDto,
  ) {
    return this.s.reversePayment(b, id, u.sub, d.reason);
  }
}
