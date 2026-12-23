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
import { BusinessOwnerGuard } from '../../common/guards/business-owner.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { BusinessDashboardService } from './business-dashboard.service.js';
import {
  DashboardFilterDto,
  DashboardTrendDto,
} from './dto/dashboard-filter.dto.js';

/**
 * Stable Owner-facing dashboard contract. The implementation deliberately
 * delegates to BusinessDashboardService so all dashboard totals have one
 * source of truth.
 */
@ApiTags('Owner Dashboard')
@ApiBearerAuth()
@Controller('dashboard/owner')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  BusinessOwnerGuard,
  PlanFeatureGuard,
  PermissionsGuard,
)
@RequiresPlanFeature('dashboard')
@Permissions('dashboard.view')
@Throttle({ default: { limit: 60, ttl: 60_000 } })
export class OwnerDashboardController {
  constructor(private readonly dashboard: BusinessDashboardService) {}

  @Get()
  root(@CurrentUser() user: AuthUser, @Query() query: DashboardFilterDto) {
    return this.dashboard.summary(user, query);
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthUser, @Query() query: DashboardFilterDto) {
    return this.dashboard.summary(user, query);
  }

  @Get('sales-trend')
  salesTrend(
    @CurrentUser() user: AuthUser,
    @Query() query: DashboardTrendDto,
  ) {
    return this.dashboard.salesTrend(user, query);
  }

  @Get('sales-by-category')
  salesByCategory(
    @CurrentUser() user: AuthUser,
    @Query() query: DashboardFilterDto,
  ) {
    return this.dashboard.salesByCategory(user, query);
  }

  @Get('payment-methods')
  paymentMethods(
    @CurrentUser() user: AuthUser,
    @Query() query: DashboardFilterDto,
  ) {
    return this.dashboard.paymentMethods(user, query);
  }

  @Get('profitability-trend')
  profitability(
    @CurrentUser() user: AuthUser,
    @Query() query: DashboardTrendDto,
  ) {
    return this.dashboard.profitabilityTrend(user, query);
  }

  @Get('expenses-by-category')
  expensesByCategory(
    @CurrentUser() user: AuthUser,
    @Query() query: DashboardFilterDto,
  ) {
    return this.dashboard.expensesByCategory(user, query);
  }

  @Get('branch-performance')
  branchPerformance(
    @CurrentUser() user: AuthUser,
    @Query() query: DashboardFilterDto,
  ) {
    return this.dashboard.branchPerformance(user, query);
  }

  @Get('attention-items')
  attention(
    @CurrentUser() user: AuthUser,
    @Query() query: DashboardFilterDto,
  ) {
    return this.dashboard.attentionItems(user, query);
  }
}
