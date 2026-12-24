import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { AuditQueryDto } from './audit-query.dto.js';
@ApiTags('Audit Logs')
@ApiBearerAuth()
@RequiresPlanFeature('audit_logs')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller('audit-logs')
export class AuditController {
  constructor(private db: DataSource) {}
  private range(q: AuditQueryDto) {
    const to = q.dateTo ? new Date(q.dateTo) : new Date();
    const from = q.dateFrom
      ? new Date(q.dateFrom)
      : new Date(to.getTime() - 30 * 86400000);
    if (from > to || (to.getTime() - from.getTime()) / 86400000 > 366)
      throw new BadRequestException(
        'Audit date range must be valid and no longer than 366 days',
      );
    return [from, to];
  }
  @Get() @Permissions('audit_logs.view') async list(
    @CurrentBusiness() b: string,
    @Query() q: AuditQueryDto,
  ) {
    const [from, to] = this.range(q);
    const p: any[] = [b, from, to, q.limit, (q.page - 1) * q.limit];
    let f = '';
    for (const [k, col] of [
      ['userId', 'user_id'],
      ['branchId', 'branch_id'],
      ['module', 'module'],
      ['action', 'action'],
      ['entityType', 'entity_type'],
      ['entityId', 'entity_id'],
      ['entityReference', 'entity_reference'],
      ['category', 'event_category'],
      ['outcome', 'outcome'],
      ['severity', 'severity'],
      ['requestId', 'request_id'],
      ['correlationId', 'correlation_id'],
    ] as const)
      if (q[k]) {
        p.push(q[k]);
        f += ` AND ${col}=$${p.length}`;
      }
    if (q.search) {
      p.push(`%${q.search}%`);
      f += ` AND(action ILIKE $${p.length} OR entity_reference ILIKE $${p.length})`;
    }
    const data = await this.db.query(
      `SELECT id,business_id,branch_id,user_id,action,module,entity_type,entity_id,entity_reference,event_category,outcome,severity,reason,request_id,correlation_id,created_at,count(*)OVER()::int total_count FROM audit_logs WHERE business_id=$1 AND created_at BETWEEN $2 AND $3${f} ORDER BY created_at DESC LIMIT $4 OFFSET $5`,
      p,
    );
    const total = data[0]?.total_count ?? 0;
    for (const x of data) delete x.total_count;
    return {
      data,
      total,
      page: q.page,
      limit: q.limit,
      filters: { dateFrom: from, dateTo: to },
    };
  }
  @Get('entity/:entityType/:entityId') @Permissions('audit_logs.view') history(
    @CurrentBusiness() b: string,
    @Param('entityType') type: string,
    @Param('entityId', ParseUUIDPipe) id: string,
    @Query() q: AuditQueryDto,
  ) {
    q.entityType = type;
    q.entityId = id;
    return this.list(b, q);
  }
  @Get(':id') @Permissions('audit_logs.view') async get(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const detailed =
      u.permissions?.includes('audit_logs.view_sensitive_changes') ||
      u.platformRole === 'PLATFORM_ADMIN';
    const cols = detailed
      ? '*'
      : 'id,business_id,branch_id,user_id,action,module,entity_type,entity_id,entity_reference,event_category,outcome,severity,reason,request_id,correlation_id,ip_address,user_agent,created_at';
    const [r] = await this.db.query(
      `SELECT ${cols} FROM audit_logs WHERE id=$1 AND business_id=$2`,
      [id, b],
    );
    if (!r) throw new NotFoundException('Audit Log not found');
    return r;
  }
}
