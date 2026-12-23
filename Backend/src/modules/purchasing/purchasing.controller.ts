import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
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
  CreatePoDto,
  CreatePurchaseReturnDto,
  CreateReceiptDto,
  CreateSupplierInvoiceDto,
  ListDto,
  UpdatePoDto,
} from './purchasing.dto.js';
import { PurchasingService } from './purchasing.service.js';
@ApiTags('Purchasing')
@ApiBearerAuth()
@RequiresPlanFeature('purchasing')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  PlanFeatureGuard,
  PermissionsGuard,
)
@Controller()
export class PurchasingController {
  constructor(private s: PurchasingService) {}
  private scope(user: AuthUser, query: ListDto) {
    if (!user.isBusinessOwner) {
      if (!user.branchId)
        throw new ForbiddenException('Branch context required');
      query.branchId = user.branchId;
    }
    return query;
  }
  @Get('purchase-orders') @Permissions('purchase_orders.view') pos(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Query() q: ListDto,
  ) {
    return this.s.list('purchase_orders', b, this.scope(u, q));
  }
  @Post('purchase-orders') @Permissions('purchase_orders.manage') po(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: CreatePoDto,
  ) {
    this.s.assertRequestedBranch(u, d.branchId);
    return this.s.createPo(b, u.sub, d);
  }
  @Get('purchase-orders/:id') @Permissions('purchase_orders.view') async getPo(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertDocumentAccess('purchase_orders', b, id, u);
    return this.s.get(
      'purchase_orders',
      b,
      id,
      'purchase_order_lines',
      'purchase_order_id',
    );
  }
  @Put('purchase-orders/:id')
  @Permissions('purchase_orders.manage')
  async updatePo(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: UpdatePoDto,
  ) {
    await this.s.assertDocumentAccess('purchase_orders', b, id, u);
    this.s.assertRequestedBranch(u, d.branchId);
    return this.s.updatePo(b, u.sub, id, d);
  }
  @Post('purchase-orders/:id/open')
  @Permissions('purchase_orders.open')
  async open(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertDocumentAccess('purchase_orders', b, id, u);
    return this.s.openPo(b, id);
  }
  @Post('purchase-orders/:id/cancel')
  @Permissions('purchase_orders.cancel')
  async cancel(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertDocumentAccess('purchase_orders', b, id, u);
    return this.s.cancelPo(b, id);
  }
  @Get('goods-receipts') @Permissions('goods_receipts.view') receipts(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Query() q: ListDto,
  ) {
    return this.s.list('goods_receipts', b, this.scope(u, q));
  }
  @Post('goods-receipts') @Permissions('goods_receipts.manage') receipt(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: CreateReceiptDto,
  ) {
    this.s.assertRequestedBranch(u, d.branchId);
    return this.s.createReceipt(b, u.sub, d);
  }
  @Get('goods-receipts/:id')
  @Permissions('goods_receipts.view')
  async getReceipt(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertDocumentAccess('goods_receipts', b, id, u);
    return this.s.get(
      'goods_receipts',
      b,
      id,
      'goods_receipt_lines',
      'goods_receipt_id',
    );
  }
  @Post('goods-receipts/:id/post')
  @Permissions('goods_receipts.post')
  async post(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertDocumentAccess('goods_receipts', b, id, u);
    return this.s.postReceipt(b, u.sub, id);
  }
  @Get('supplier-invoices') @Permissions('supplier_invoices.view') invoices(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Query() q: ListDto,
  ) {
    return this.s.invoices(b, this.scope(u, q));
  }
  @Post('supplier-invoices')
  @Permissions('supplier_invoices.manage')
  createInvoice(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: CreateSupplierInvoiceDto,
  ) {
    this.s.assertRequestedBranch(u, d.branchId);
    return this.s.createInvoice(b, u.sub, d);
  }
  @Get('supplier-invoices/:id')
  @Permissions('supplier_invoices.view')
  async invoice(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertDocumentAccess('supplier_invoices', b, id, u);
    return this.s.invoice(b, id);
  }
  @Post('supplier-invoices/:id/post')
  @Permissions('supplier_invoices.post')
  async postSupplierInvoice(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertDocumentAccess('supplier_invoices', b, id, u);
    return this.s.postInvoice(b, u.sub, id);
  }
  @Get('purchase-returns') @Permissions('purchase_returns.view') returns(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Query() q: ListDto,
  ) {
    return this.s.returns(b, this.scope(u, q));
  }
  @Post('purchase-returns')
  @Permissions('purchase_returns.manage')
  createReturn(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: CreatePurchaseReturnDto,
  ) {
    this.s.assertRequestedBranch(u, d.branchId);
    return this.s.createReturn(b, u.sub, d);
  }
  @Get('purchase-returns/:id')
  @Permissions('purchase_returns.view')
  async purchaseReturn(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertDocumentAccess('purchase_returns', b, id, u);
    return this.s.purchaseReturn(b, id);
  }
  @Post('purchase-returns/:id/post')
  @Permissions('purchase_returns.post')
  async postReturn(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertDocumentAccess('purchase_returns', b, id, u);
    return this.s.postReturn(b, u.sub, id);
  }
  @Post('purchase-returns/:id/cancel')
  @Permissions('purchase_returns.manage')
  async cancelReturn(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.s.assertDocumentAccess('purchase_returns', b, id, u);
    return this.s.cancelReturn(b, u.sub, id);
  }
}
