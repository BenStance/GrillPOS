import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { BusinessDashboardService } from './business-dashboard.service.js';
import { DashboardFilterDto, DashboardTrendDto, TopSellingItemsDto } from './dto/dashboard-filter.dto.js';

@ApiTags('Business Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PlanFeatureGuard, PermissionsGuard)
@RequiresPlanFeature('dashboard')
@Permissions('dashboard.view')
@Throttle({ default: { limit: 60, ttl: 60_000 } })
export class DashboardController {
  constructor(private readonly dashboard: BusinessDashboardService) {}
  @Get('summary') summary(@CurrentUser() u: AuthUser, @Query() q: DashboardFilterDto) { return this.dashboard.summary(u, q); }
  @Get('sales-trend') salesTrend(@CurrentUser() u: AuthUser, @Query() q: DashboardTrendDto) { return this.dashboard.salesTrend(u, q); }
  @Get('sales-by-category') salesByCategory(@CurrentUser() u: AuthUser, @Query() q: DashboardFilterDto) { return this.dashboard.salesByCategory(u, q); }
  @Get('top-selling-items') topItems(@CurrentUser() u: AuthUser, @Query() q: TopSellingItemsDto) { return this.dashboard.topSellingItems(u, q); }
  @Get('payment-methods') paymentMethods(@CurrentUser() u: AuthUser, @Query() q: DashboardFilterDto) { return this.dashboard.paymentMethods(u, q); }
  @Get('expenses-trend') expensesTrend(@CurrentUser() u: AuthUser, @Query() q: DashboardTrendDto) { return this.dashboard.expensesTrend(u, q); }
  @Get('expenses-by-category') expensesByCategory(@CurrentUser() u: AuthUser, @Query() q: DashboardFilterDto) { return this.dashboard.expensesByCategory(u, q); }
  @Get('profitability-trend') profitability(@CurrentUser() u: AuthUser, @Query() q: DashboardTrendDto) { return this.dashboard.profitabilityTrend(u, q); }
  @Get('inventory-overview') inventory(@CurrentUser() u: AuthUser, @Query() q: DashboardFilterDto) { return this.dashboard.inventoryOverview(u, q); }
  @Get('branch-performance') branches(@CurrentUser() u: AuthUser, @Query() q: DashboardFilterDto) { return this.dashboard.branchPerformance(u, q); }
  @Get('shift-summary') shifts(@CurrentUser() u: AuthUser, @Query() q: DashboardFilterDto) { return this.dashboard.shiftSummary(u, q); }
  @Get('attention-items') attention(@CurrentUser() u: AuthUser, @Query() q: DashboardFilterDto) { return this.dashboard.attentionItems(u, q); }
}
