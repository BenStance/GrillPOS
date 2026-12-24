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
import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  AdjustmentDto,
  CountDto,
  CountLinesDto,
  RequisitionDto,
  TransferDto,
} from './inventory.dto.js';
import { InventoryDocumentsService } from './inventory-documents.service.js';

@ApiTags('Inventory Documents')
@ApiBearerAuth()
@RequiresPlanFeature('inventory')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  BranchAccessGuard,
  PermissionsGuard,
  PlanFeatureGuard,
)
@Controller('inventory')
export class InventoryDocumentsController {
  constructor(private service: InventoryDocumentsService) {}
  private page(q: Record<string, string | undefined>) {
    return {
      page: Number(q.page) || 1,
      limit: Math.min(Number(q.limit) || 20, 100),
      status: q.status,
    };
  }
  @Get('adjustments') @Permissions('stock_adjustments.view') adjustments(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: Record<string, string | undefined>,
  ) {
    const x = this.page(q);
    return this.service.adjustments(b, br, x.page, x.limit, x.status);
  }
  @Post('adjustments')
  @Permissions('stock_adjustments.manage')
  createAdjustment(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: AdjustmentDto,
  ) {
    return this.service.createAdjustment(b, u, d);
  }
  @Get('adjustments/:id') @Permissions('stock_adjustments.view') adjustment(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.adjustment(b, id, u);
  }
  @Post('adjustments/:id/post')
  @Permissions('stock_adjustments.post')
  postAdjustment(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.postAdjustment(b, u, id);
  }
  @Post('adjustments/:id/cancel')
  @Permissions('stock_adjustments.manage')
  cancelAdjustment(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.cancel('stock_adjustments', b, u, id);
  }
  @Get('transfers') @Permissions('stock_transfers.view') transfers(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: Record<string, string | undefined>,
  ) {
    const x = this.page(q);
    return this.service.transfers(b, br, x.page, x.limit, x.status);
  }
  @Post('transfers') @Permissions('stock_transfers.manage') createTransfer(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: TransferDto,
  ) {
    return this.service.createTransfer(b, u, d);
  }
  @Get('transfers/:id') @Permissions('stock_transfers.view') transfer(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.transfer(b, id, u);
  }
  @Post('transfers/:id/dispatch') @Permissions('stock_transfers.post') dispatch(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.dispatch(b, u, id);
  }
  @Post('transfers/:id/receive') @Permissions('stock_transfers.post') receive(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.receive(b, u, id);
  }
  @Post('transfers/:id/cancel')
  @Permissions('stock_transfers.manage')
  cancelTransfer(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.cancel('stock_transfers', b, u, id);
  }
  @Get('stock-counts') @Permissions('stock_counts.view') counts(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Query() q: Record<string, string | undefined>,
  ) {
    const x = this.page(q);
    if (q.branchId && q.branchId !== br)
      return this.service.countsForBranch(
        b,
        q.branchId,
        u,
        x.page,
        x.limit,
        x.status,
      );
    return this.service.counts(b, br, x.page, x.limit, x.status);
  }
  @Post('stock-counts') @Permissions('stock_counts.manage') createCount(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: CountDto,
  ) {
    return this.service.createCount(b, u, d);
  }
  @Get('stock-counts/:id') @Permissions('stock_counts.view') count(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.count(b, id, u);
  }
  @Patch('stock-counts/:id/lines')
  @Permissions('stock_counts.manage')
  saveCount(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: CountLinesDto,
  ) {
    return this.service.saveCount(b, u, id, d);
  }
  @Post('stock-counts/:id/post') @Permissions('stock_counts.post') postCount(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.postCount(b, u, id);
  }
  @Post('stock-counts/:id/cancel')
  @Permissions('stock_counts.manage')
  cancelCount(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.cancel('stock_counts', b, u, id);
  }
  @Get('requisitions') @Permissions('stock_requisitions.view') requisitions(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: Record<string, string | undefined>,
  ) {
    const x = this.page(q);
    return this.service.requisitions(b, br, x.page, x.limit, x.status);
  }
  @Post('requisitions')
  @Permissions('stock_requisitions.manage')
  createRequisition(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: RequisitionDto,
  ) {
    return this.service.createRequisition(b, u, d);
  }
  @Get('requisitions/:id') @Permissions('stock_requisitions.view') requisition(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.requisition(b, id, u);
  }
  @Post('requisitions/:id/submit')
  @Permissions('stock_requisitions.manage')
  submitRequisition(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.submitRequisition(b, u, id);
  }
  @Post('requisitions/:id/fulfil')
  @Permissions('stock_requisitions.issue')
  fulfilRequisition(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.fulfilRequisition(b, u, id);
  }
  @Post('requisitions/:id/cancel')
  @Permissions('stock_requisitions.manage')
  cancelRequisition(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.cancel('stock_requisitions', b, u, id);
  }
}
