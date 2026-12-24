import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdvancedReportingService } from './advanced-reporting.service.js';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentBranch } from '../../common/decorators/current-branch.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
@ApiTags('Advanced Reporting')
@ApiBearerAuth()
@RequiresPlanFeature('advanced_reporting')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  BranchAccessGuard,
  PermissionsGuard, PlanFeatureGuard,)
@Controller('advanced-reports')
export class AdvancedReportingController {
  constructor(private s: AdvancedReportingService) {}
  @Get('dashboard') @Permissions('reports.advanced.view') dashboard(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query('dateFrom') f?: string,
    @Query('dateTo') t?: string,
  ) {
    return this.s.dashboard(b, f, t, br);
  }
  @Get('sales') @Permissions('reports.advanced.view') sales(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query('dateFrom') f?: string,
    @Query('dateTo') t?: string,
  ) {
    return this.s.sales(b, f, t, br);
  }
  @Get('branches/compare') @Permissions('multi_branch.view') compare(
    @CurrentBusiness() b: string,
    @Query('dateFrom') f?: string,
    @Query('dateTo') t?: string,
  ) {
    return this.s.branchComparison(b, f, t);
  }
  @Get('inventory') @Permissions('reports.inventory.view') inventory(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
  ) {
    return this.s.inventory(b, br);
  }
  @Get('waste') @Permissions('controlled_consumption.costs.view') waste(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query('dateFrom') f?: string,
    @Query('dateTo') t?: string,
  ) {
    return this.s.waste(b, br, f, t);
  }
}
