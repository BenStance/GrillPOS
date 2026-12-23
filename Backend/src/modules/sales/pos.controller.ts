import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  PosCreateOrderDto,
  PosBatchLinesDto,
  PosDiscountDto,
  PosMenuQueryDto,
  PosOrdersQueryDto,
  PosPaymentsDto,
  PosReasonDto,
  PosScopeDto,
  PosTabsQueryDto,
  PosUpdateOrderDto,
} from './pos.dto.js';
import { PosService } from './pos.service.js';
import { OrderLineDto, UpdateOrderLineDto } from './sales.dto.js';

@ApiTags('Point of Sale')
@ApiBearerAuth()
@Controller('pos')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  PlanFeatureGuard,
  PermissionsGuard,
)
@RequiresPlanFeature('sales_pos')
@Throttle({ default: { limit: 120, ttl: 60_000 } })
export class PosController {
  constructor(private readonly pos: PosService) {}

  @Get('initialize')
  @Permissions('sales.tabs.view')
  initialize(@CurrentUser() user: AuthUser, @Query() query: PosScopeDto) {
    return this.pos.initialize(user, query.branchId, query.stockLocationId);
  }

  @Get('menu')
  @Permissions('menus.view', 'products.view')
  menu(@CurrentUser() user: AuthUser, @Query() query: PosMenuQueryDto) {
    return this.pos.menu(user, query);
  }

  @Get('tables')
  @Permissions('service_tables.view')
  tables(@CurrentUser() user: AuthUser, @Query() query: PosScopeDto) {
    return this.pos.tables(user, query.branchId);
  }

  @Get('tabs')
  @Permissions('sales.tabs.view')
  tabs(@CurrentUser() user: AuthUser, @Query() query: PosTabsQueryDto) {
    return this.pos.listTabs(user, query);
  }

  @Post('orders')
  @Permissions('sales.orders.create')
  createOrder(@CurrentUser() user: AuthUser, @Body() dto: PosCreateOrderDto) {
    return this.pos.createOrder(user, dto);
  }

  @Get('orders')
  @Permissions('sales.orders.view')
  listOrders(@CurrentUser() user: AuthUser, @Query() query: PosOrdersQueryDto) {
    return this.pos.listOrders(user, query);
  }

  @Get('orders/:orderId')
  @Permissions('sales.orders.view')
  order(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    return this.pos.order(user, orderId);
  }

  @Patch('orders/:orderId')
  @Permissions('sales.orders.create')
  updateOrder(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: PosUpdateOrderDto,
  ) {
    return this.pos.updateOrder(user, orderId, dto);
  }

  @Post('orders/:orderId/lines')
  @Permissions('sales.orders.create')
  addLine(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: OrderLineDto,
  ) {
    return this.pos.addLine(user, orderId, dto);
  }

  @Post('orders/:orderId/lines/batch')
  @Permissions('sales.orders.create')
  addLines(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: PosBatchLinesDto,
  ) {
    return this.pos.addLines(user, orderId, dto.lines);
  }

  @Patch('orders/:orderId/lines/:lineId')
  @Permissions('sales.orders.create')
  updateLine(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Param('lineId', ParseUUIDPipe) lineId: string,
    @Body() dto: UpdateOrderLineDto,
  ) {
    return this.pos.updateLine(user, orderId, lineId, dto);
  }

  @Delete('orders/:orderId/lines/:lineId')
  @Permissions('sales.orders.create')
  deleteLine(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Param('lineId', ParseUUIDPipe) lineId: string,
  ) {
    return this.pos.deleteLine(user, orderId, lineId);
  }

  @Post('orders/:orderId/send')
  @Permissions('sales.orders.send')
  send(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    return this.pos.send(user, orderId);
  }

  @Post('orders/:orderId/discount')
  @Permissions('sales.discounts.apply')
  discount(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: PosDiscountDto,
  ) {
    return this.pos.discount(user, orderId, dto);
  }

  @Post('orders/:orderId/void')
  @Permissions('sales.lines.void')
  voidOrder(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: PosReasonDto,
  ) {
    return this.pos.voidOrder(user, orderId, dto.reason);
  }

  @Post('orders/:orderId/close')
  @Permissions('sales.tabs.manage')
  closeOrder(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    return this.pos.closeOrder(user, orderId);
  }

  @Post('orders/:orderId/open-tab')
  @Permissions('sales.tabs.manage')
  openTab(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    return this.pos.order(user, orderId).then(() => this.pos.tabForOrder(user.businessId!, orderId));
  }

  @Post('tabs/:tabId/close')
  @Permissions('sales.tabs.manage')
  closeTab(
    @CurrentUser() user: AuthUser,
    @Param('tabId', ParseUUIDPipe) tabId: string,
  ) {
    return this.pos.closeTab(user, tabId);
  }

  @Post('orders/:orderId/payments')
  @Permissions('sales.payments.create')
  paymentsCreate(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: PosPaymentsDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.pos.pay(user, orderId, dto, idempotencyKey);
  }

  @Get('orders/:orderId/payments')
  @Permissions('sales.payments.view')
  payments(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    return this.pos.payments(user, orderId);
  }

  @Post('orders/:orderId/payments/:paymentId/void')
  @Permissions('sales.payments.reverse')
  paymentVoid(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Body() dto: PosReasonDto,
  ) {
    return this.pos.reversePayment(user, orderId, paymentId, dto.reason);
  }

  @Get('orders/:orderId/receipt')
  @Permissions('sales.receipts.view')
  receipt(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    return this.pos.receipt(user, orderId);
  }
}
