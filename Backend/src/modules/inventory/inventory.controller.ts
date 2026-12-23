import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { DataSource } from 'typeorm';
class InventoryQuery {
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsUUID() branchId?: string;
  @IsOptional() @IsUUID() stockLocationId?: string;
  @IsOptional() @IsUUID() productId?: string;
}
@ApiTags('Inventory')
@ApiBearerAuth()
@RequiresPlanFeature('inventory')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  PlanFeatureGuard,
  PermissionsGuard,
)
@Controller('inventory')
export class InventoryController {
  constructor(private db: DataSource) {}
  private async list(
    table: string,
    b: string,
    q: InventoryQuery,
    user: AuthUser,
  ) {
    if (q.branchId && !user.isBusinessOwner) {
      const [allowed] = await this.db.query(
        `SELECT 1 FROM business_user_branches WHERE business_user_id=$1 AND branch_id=$2 AND is_active LIMIT 1`,
        [user.membershipId, q.branchId],
      );
      if (!allowed) return [];
    }
    const p: any[] = [b, q.limit, (q.page - 1) * q.limit];
    let f = '';
    for (const [k, col] of [
      ['branchId', 'branch_id'],
      ['stockLocationId', 'stock_location_id'],
      ['productId', 'product_id'],
    ] as const)
      if (q[k]) {
        p.push(q[k]);
        f += ` AND ${col}=$${p.length}`;
      }
    const rows = await this.db.query(
      `SELECT * FROM ${table} WHERE business_id=$1${f} ORDER BY ${table === 'inventory_balances' ? 'updated_at' : 'posting_date'} DESC LIMIT $2 OFFSET $3`,
      p,
    );
    if (
      !user.isBusinessOwner &&
      !user.permissions?.includes('inventory_costs.view')
    )
      for (const row of rows) {
        delete row.average_unit_cost;
        delete row.inventory_value;
        delete row.unit_cost;
        delete row.total_cost;
      }
    return rows;
  }
  @Get('balances') @Permissions('inventory.view') balances(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Query() q: InventoryQuery,
  ) {
    return this.list('inventory_balances', b, q, u);
  }
  @Get('balances/:productId') @Permissions('inventory.view') product(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('productId', ParseUUIDPipe) p: string,
    @Query() q: InventoryQuery,
  ) {
    q.productId = p;
    return this.list('inventory_balances', b, q, u);
  }
  @Get('ledger') @Permissions('inventory.view') ledger(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Query() q: InventoryQuery,
  ) {
    return this.list('inventory_ledger_entries', b, q, u);
  }
  @Get('ledger/:id') @Permissions('inventory.view') async entry(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const [r] = await this.db.query(
      `SELECT le.* FROM inventory_ledger_entries le WHERE le.business_id=$1 AND le.id=$2 AND ($3::boolean OR EXISTS(SELECT 1 FROM business_user_branches bub WHERE bub.business_user_id=$4::uuid AND bub.branch_id=le.branch_id AND bub.is_active))`,
      [b, id, u.isBusinessOwner === true, u.membershipId],
    );
    if (
      r &&
      !u.isBusinessOwner &&
      !u.permissions?.includes('inventory_costs.view')
    ) {
      delete r.unit_cost;
      delete r.total_cost;
    }
    return r;
  }
}
