import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min, Max } from 'class-validator';
import { DataSource } from 'typeorm';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { AuditService } from '../audit/audit.service.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
class Rq {
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
@ApiTags('Receipts')
@ApiBearerAuth()
@RequiresPlanFeature('sales_pos')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller('receipts')
export class ReceiptsController {
  constructor(
    private db: DataSource,
    private audit: AuditService,
  ) {}
  @Get() @Permissions('sales.receipts.view') list(
    @CurrentBusiness() b: string,
    @Query() q: Rq,
  ) {
    return this.db.query(
      `SELECT * FROM receipts WHERE business_id=$1 ORDER BY issued_at DESC LIMIT $2 OFFSET $3`,
      [b, q.limit, (q.page - 1) * q.limit],
    );
  }
  @Get(':id') @Permissions('sales.receipts.view') async get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const [r] = await this.db.query(
      `SELECT * FROM receipts WHERE id=$1 AND business_id=$2`,
      [id, b],
    );
    if (!r) return null;
    r.lines = await this.db.query(
      `SELECT * FROM receipt_lines WHERE receipt_id=$1`,
      [id],
    );
    r.payments = await this.db.query(
      `SELECT * FROM receipt_payments WHERE receipt_id=$1`,
      [id],
    );
    return r;
  }
  @Post(':id/reprint') @Permissions('sales.receipts.reprint') async print(
    @CurrentBusiness() b: string,
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.db.transaction(async (manager) => {
      const [receipt] = await manager.query(
        `UPDATE receipts SET print_count=print_count+1,last_printed_at=now()WHERE id=$1 AND business_id=$2 RETURNING *`,
        [id, b],
      );
      if (!receipt) return null;
      await this.audit.record(
        {
          businessId: b,
          branchId: receipt.branch_id,
          userId: user.sub,
          action: 'SALES_RECEIPT_REPRINTED',
          module: 'SALES',
          entityType: 'receipt',
          entityId: id,
          entityReference: receipt.receipt_number,
          eventCategory: 'TRANSACTION',
          newValues: { printCount: receipt.print_count },
        },
        manager,
      );
      return receipt;
    });
  }
}
