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
import { CurrentBranch } from '../../common/decorators/current-branch.decorator.js';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  CancelExpenseDto,
  CategoryDto,
  CategoryStatusDto,
  ExpenseDto,
  ExpenseQueryDto,
} from './expenses.dto.js';
import { ExpensesService } from './expenses.service.js';
@ApiTags('Expenses')
@ApiBearerAuth()
@RequiresPlanFeature('expenses')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller()
export class ExpensesController {
  constructor(private s: ExpensesService) {}
  private branch(x: string | null) {
    if (!x) throw new Error('Branch context required');
    return x;
  }
  @Get('expense-categories') @Permissions('expense_categories.view') categories(
    @CurrentBusiness() b: string,
  ) {
    return this.s.categories(b);
  }
  @Post('expense-categories')
  @Permissions('expense_categories.manage')
  category(@CurrentBusiness() b: string, @Body() d: CategoryDto) {
    return this.s.category(b, d);
  }
  @Put('expense-categories/:id')
  @Permissions('expense_categories.manage')
  updateCategory(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: CategoryDto,
  ) {
    return this.s.category(b, d, id);
  }
  @Patch('expense-categories/:id/status')
  @Permissions('expense_categories.manage')
  categoryStatus(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: CategoryStatusDto,
  ) {
    return this.s.categoryStatus(b, id, d.isActive);
  }
  @Get('expenses') @Permissions('expenses.view') list(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @Query() q: ExpenseQueryDto,
  ) {
    return this.s.list(b, this.branch(br), q);
  }
  @Post('expenses') @Permissions('expenses.create') create(
    @CurrentBusiness() b: string,
    @CurrentBranch() br: string | null,
    @CurrentUser() u: AuthUser,
    @Body() d: ExpenseDto,
  ) {
    return this.s.create(b, this.branch(br), u.sub, d);
  }
  @Get('expenses/:id') @Permissions('expenses.view') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.get(b, id);
  }
  @Put('expenses/:id') @Permissions('expenses.create') update(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: ExpenseDto,
  ) {
    return this.s.update(b, id, d);
  }
  @Post('expenses/:id/post') @Permissions('expenses.post') post(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.post(b, id, u.sub);
  }
  @Post('expenses/:id/cancel') @Permissions('expenses.cancel') cancel(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: CancelExpenseDto,
  ) {
    return this.s.cancel(b, id, u.sub, d.reason);
  }
}
