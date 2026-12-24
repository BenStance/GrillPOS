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
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccountingService } from './accounting.service.js';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentBranch } from '../../common/decorators/current-branch.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
@ApiTags('Accounting and General Ledger')
@ApiBearerAuth()
@RequiresPlanFeature('accounting')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  BranchAccessGuard,
  PermissionsGuard, PlanFeatureGuard,)
@Controller('accounting')
export class AccountingController {
  constructor(private s: AccountingService) {}
  private branch(x: string | null) {
    if (!x) throw new Error('Branch context required');
    return x;
  }
  @Get('accounts') @Permissions('accounting.view') a(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
  ) {
    return this.s.accounts(b, br);
  }
  @Post('accounts') @Permissions('accounting.setup') ac(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: any,
  ) {
    return this.s.createAccount(b, u, d);
  }
  @Get('accounts/:id') @Permissions('accounting.view') ad(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.account(b, id);
  }
  @Put('accounts/:id') @Permissions('accounting.setup') au(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.updateAccount(b, id, d);
  }
  @Patch('accounts/:id/status') @Permissions('accounting.setup') ast(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.status(b, id, !!d.isActive);
  }
  @Get('fiscal-years') @Permissions('accounting.view') fy(
    @CurrentBusiness() b: string,
  ) {
    return this.s.fiscalYears(b);
  }
  @Post('fiscal-years') @Permissions('accounting.setup') fyc(
    @CurrentBusiness() b: string,
    @Body() d: any,
  ) {
    return this.s.createFiscalYear(b, d);
  }
  @Get('periods') @Permissions('accounting.view') p(
    @CurrentBusiness() b: string,
  ) {
    return this.s.periods(b);
  }
  @Post('periods') @Permissions('accounting.setup') pc(
    @CurrentBusiness() b: string,
    @Body() d: any,
  ) {
    return this.s.createPeriod(b, d);
  }
  @Post('periods/:id/status') @Permissions('accounting.setup') ps(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.periodStatus(b, u, id, d.status, d.reason);
  }
  @Get('transactions') @Permissions('accounting.view') tx(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
  ) {
    return this.s.transactions(b, br);
  }
  @Get('ledger-entries') @Permissions('accounting.view') entries(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query('accountId') accountId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.s.ledgerEntries(b, br, { accountId, dateFrom, dateTo, page: Number(page), limit: Number(limit) });
  }
  @Get('transactions/:id') @Permissions('accounting.view') td(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.transaction(b, id);
  }
  @Post('transactions') @Permissions('accounting.post') post(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Body() d: any,
  ) {
    return this.s.post(b, this.branch(br), u, d);
  }
  @Post('transactions/:id/reverse') @Permissions('accounting.reverse') rev(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: any,
  ) {
    return this.s.reverse(b, this.branch(br), u, id, d);
  }
  @Get('accounts/:id/ledger') @Permissions('accounting.view') gl(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('dateFrom') f?: string,
    @Query('dateTo') t?: string,
  ) {
    return this.s.ledger(b, id, f, t);
  }
  @Get('trial-balance') @Permissions('accounting.view') tb(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query('dateFrom') f?: string,
    @Query('dateTo') t?: string,
  ) {
    return this.s.trial(b, f, t, br);
  }
  @Get('income-statement') @Permissions('accounting.view') income(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query('dateFrom') f?: string,
    @Query('dateTo') t?: string,
  ) {
    return this.s.incomeStatement(b, this.branch(br), f, t);
  }
  @Get('balance-sheet') @Permissions('accounting.view') balance(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query('asOf') asOf?: string,
  ) {
    return this.s.balanceSheet(b, this.branch(br), asOf);
  }
}
