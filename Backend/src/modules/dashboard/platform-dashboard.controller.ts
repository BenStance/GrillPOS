import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { DashboardFilterDto, DashboardTrendDto, PlatformActivityDto } from './dto/dashboard-filter.dto.js';
import { PlatformDashboardService } from './platform-dashboard.service.js';

@ApiTags('Platform Dashboard')
@ApiBearerAuth()
@Controller('platform/dashboard')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@Permissions('platform.dashboard.view')
@Throttle({ default: { limit: 60, ttl: 60_000 } })
export class PlatformDashboardController {
  constructor(private readonly dashboard: PlatformDashboardService) {}
  @Get('summary') summary(@CurrentUser() u: AuthUser, @Query() q: DashboardFilterDto) { return this.dashboard.summary(u.sub, q); }
  @Get('revenue-trend') revenue(@Query() q: DashboardTrendDto) { return this.dashboard.revenueTrend(q); }
  @Get('business-growth') growth(@Query() q: DashboardTrendDto) { return this.dashboard.businessGrowth(q); }
  @Get('subscription-distribution') distribution() { return this.dashboard.subscriptionDistribution(); }
  @Get('subscription-status') status() { return this.dashboard.subscriptionStatus(); }
  @Get('revenue-by-plan') byPlan(@Query() q: DashboardFilterDto) { return this.dashboard.revenueByPlan(q); }
  @Get('recent-activity') activity(@Query() q: PlatformActivityDto) { return this.dashboard.recentActivity(q); }
  @Get('attention-items') attention() { return this.dashboard.attentionItems(); }
}
