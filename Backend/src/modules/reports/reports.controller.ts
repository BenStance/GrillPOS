import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBranch } from '../../common/decorators/current-branch.decorator.js';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import { ReportFilterDto } from './report-filter.dto.js';
import { ReportsService } from './reports.service.js';
@ApiTags('Basic Reporting')
@ApiBearerAuth()
@RequiresPlanFeature('basic_reporting')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  PlanFeatureGuard,
  PermissionsGuard,
)
@Controller('reports')
export class ReportsController {
  constructor(private s: ReportsService) {}
  private branch(x: string | null) {
    if (!x) throw new Error('Branch context required');
    return x;
  }
  @Get('sales/summary') @Permissions('reports.sales.view') salesSummary(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.salesSummary(b, this.branch(br), q);
  }
  @Get('sales/by-period') @Permissions('reports.sales.view') salesPeriod(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.salesPeriod(b, this.branch(br), q);
  }
  @Get('sales/by-product')
  @Permissions('reports.sales.view', 'reports.inventory_costs.view')
  salesProduct(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.salesProduct(b, this.branch(br), q);
  }
  @Get('sales/by-category')
  @Permissions('reports.sales.view', 'reports.inventory_costs.view')
  salesCategory(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.salesProduct(b, this.branch(br), q, true);
  }
  @Get('sales/by-payment-method')
  @Permissions('reports.sales.view')
  salesPayment(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.salesPayment(b, this.branch(br), q);
  }
  @Get('sales/by-user') @Permissions('reports.sales.view') salesUser(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.salesUser(b, this.branch(br), q);
  }
  @Get('purchases/summary')
  @Permissions('reports.purchases.view')
  purchaseSummary(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.purchaseSummary(b, this.branch(br), q);
  }
  @Get('purchases/by-supplier')
  @Permissions('reports.purchases.view')
  purchaseSupplier(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.purchaseSupplier(b, this.branch(br), q);
  }
  @Get('purchases/by-product')
  @Permissions('reports.purchases.view', 'reports.inventory_costs.view')
  purchaseProduct(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.purchaseProduct(b, this.branch(br), q);
  }
  @Get('purchases/outstanding-orders')
  @Permissions('reports.purchases.view')
  outstanding(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.outstanding(b, this.branch(br), q);
  }
  @Get('inventory/valuation')
  @Permissions('reports.inventory.view', 'reports.inventory_costs.view')
  valuation(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.valuation(b, this.branch(br), q);
  }
  @Get('inventory/movements') @Permissions('reports.inventory.view') movements(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.movements(b, this.branch(br), q);
  }
  @Get('inventory/low-stock') @Permissions('reports.inventory.view') lowStock(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.lowStock(b, this.branch(br), q);
  }
  @Get('inventory/count-variance')
  @Permissions('reports.inventory.view')
  counts(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.optionalRows('stock_counts', b, this.branch(br), q);
  }
  @Get('inventory/adjustments')
  @Permissions('reports.inventory.view')
  adjustments(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.optionalRows('stock_adjustments', b, this.branch(br), q);
  }
  @Get('inventory/consistency')
  @Permissions('inventory.reconciliation.view')
  consistency(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.consistency(b, this.branch(br), q);
  }
  @Get('expenses/summary') @Permissions('reports.expenses.view') expenseSummary(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.expenseSummary(b, this.branch(br), q);
  }
  @Get('expenses/by-category')
  @Permissions('reports.expenses.view')
  expenseCategory(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.expensesGrouped(b, this.branch(br), q);
  }
  @Get('expenses/by-branch')
  @Permissions('reports.expenses.view')
  expenseBranch(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.expensesGrouped(b, this.branch(br), q, true);
  }
  @Get('expenses/details') @Permissions('reports.expenses.view') expenseDetails(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.expenseDetails(b, this.branch(br), q);
  }
  @Get('shifts/summary') @Permissions('reports.shifts.view') shifts(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.shiftSummary(b, this.branch(br), q);
  }
  @Get('shifts/payment-reconciliation')
  @Permissions('reports.shifts.view')
  shiftPayments(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.shiftPayments(b, this.branch(br), q);
  }
  @Get('shifts/cash-movements') @Permissions('reports.shifts.view') cash(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.cashMovements(b, this.branch(br), q);
  }
  @Get('profitability/summary')
  @RequiresPlanFeature('advanced_reporting')
  @Permissions('reports.profitability.view', 'reports.inventory_costs.view')
  profit(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.profitability(b, this.branch(br), q);
  }
  @Get('profitability/by-product')
  @RequiresPlanFeature('advanced_reporting')
  @Permissions('reports.profitability.view', 'reports.inventory_costs.view')
  profitProduct(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.salesProduct(b, this.branch(br), q);
  }
  @Get('profitability/by-category')
  @RequiresPlanFeature('advanced_reporting')
  @Permissions('reports.profitability.view', 'reports.inventory_costs.view')
  profitCategory(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.salesProduct(b, this.branch(br), q, true);
  }
  @Get('profitability/by-branch')
  @RequiresPlanFeature('advanced_reporting')
  @Permissions('reports.profitability.view', 'reports.inventory_costs.view')
  profitBranch(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.profitability(b, this.branch(br), q);
  }
  @Get('recipes/cost')
  @RequiresPlanFeature('advanced_reporting')
  @Permissions('recipe_costs.view')
  recipeCosts(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ReportFilterDto,
  ) {
    return this.s.recipeCosts(b, this.branch(br), q);
  }
}
