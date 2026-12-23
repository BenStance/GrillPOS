import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
@Injectable()
export class InventoryVarianceService {
  constructor(
    private db: DataSource,
    private audit: AuditService,
  ) {}
  async list(b: string, branch: string | null) {
    return this.db.query(
      `SELECT * FROM inventory_variance_sessions WHERE business_id=$1 AND($2::uuid IS NULL OR branch_id=$2) ORDER BY variance_date DESC LIMIT 100`,
      [b, branch],
    );
  }
  async detail(b: string, id: string) {
    const [s] = await this.db.query(
      `SELECT * FROM inventory_variance_sessions WHERE business_id=$1 AND id=$2`,
      [b, id],
    );
    if (!s) throw new NotFoundException('Variance session not found');
    s.lines = await this.db.query(
      `SELECT * FROM inventory_variance_lines WHERE variance_session_id=$1`,
      [id],
    );
    return s;
  }
  async create(b: string, branch: string, u: AuthUser, d: any) {
    if (!d.sessionNumber || !d.sourceType)
      throw new BadRequestException(
        'Session number and source type are required',
      );
    return this.db.transaction(async (m) => {
      const [s] = await m.query(
        `INSERT INTO inventory_variance_sessions(business_id,branch_id,stock_location_id,session_number,source_type,source_id,variance_date,notes,created_by) VALUES($1,$2,$3,$4,$5::inventory_variance_source,$6,$7,$8,$9) RETURNING *`,
        [
          b,
          branch,
          d.stockLocationId ?? null,
          d.sessionNumber,
          d.sourceType,
          d.sourceId ?? null,
          d.varianceDate ?? new Date(),
          d.notes ?? null,
          u.sub,
        ],
      );
      for (const x of d.lines ?? [])
        await m.query(
          `INSERT INTO inventory_variance_lines(variance_session_id,product_id,stock_location_id,open_container_id,expected_quantity,actual_quantity,variance_quantity,unit_cost,variance_value,variance_type,possible_cause) VALUES($1,$2,$3,$4,$5,$6,($6::numeric-$5::numeric),$7,round(($6::numeric-$5::numeric)*$7::numeric,2),CASE WHEN ($6::numeric-$5::numeric)<0 THEN 'SHORTAGE'::inventory_variance_type WHEN ($6::numeric-$5::numeric)>0 THEN 'OVERAGE'::inventory_variance_type ELSE 'NONE'::inventory_variance_type END,$8::inventory_variance_cause)`,
          [
            s.id,
            x.productId,
            x.stockLocationId ?? d.stockLocationId,
            x.openContainerId ?? null,
            x.expectedQuantity,
            x.actualQuantity,
            x.unitCost ?? 0,
            x.possibleCause ?? 'UNEXPLAINED',
          ],
        );
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u.sub,
          action: 'INVENTORY_VARIANCE_CREATED',
          module: 'INVENTORY_VARIANCE',
          entityType: 'inventory_variance_session',
          entityId: s.id,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return this.detailWithManager(m, b, s.id);
    });
  }
  private async detailWithManager(m: any, b: string, id: string) {
    const [s] = await m.query(
      `SELECT * FROM inventory_variance_sessions WHERE business_id=$1 AND id=$2`,
      [b, id],
    );
    s.lines = await m.query(
      `SELECT * FROM inventory_variance_lines WHERE variance_session_id=$1`,
      [id],
    );
    return s;
  }
  async calculate(b: string, u: AuthUser, id: string) {
    return this.db.transaction(async (m) => {
      const [s] = await m.query(
        `SELECT * FROM inventory_variance_sessions WHERE business_id=$1 AND id=$2 FOR UPDATE`,
        [b, id],
      );
      if (!s) throw new NotFoundException('Variance session not found');
      await m.query(
        `UPDATE inventory_variance_sessions SET total_shortage_value=coalesce((SELECT -sum(variance_value) FROM inventory_variance_lines WHERE variance_session_id=$1 AND variance_type='SHORTAGE'),0),total_overage_value=coalesce((SELECT sum(variance_value) FROM inventory_variance_lines WHERE variance_session_id=$1 AND variance_type='OVERAGE'),0),net_variance_value=coalesce((SELECT sum(variance_value) FROM inventory_variance_lines WHERE variance_session_id=$1),0),status='CALCULATED',updated_at=now() WHERE id=$1`,
        [id],
      );
      await this.audit.record(
        {
          businessId: b,
          userId: u.sub,
          action: 'INVENTORY_VARIANCE_CALCULATED',
          module: 'INVENTORY_VARIANCE',
          entityType: 'inventory_variance_session',
          entityId: id,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return this.detailWithManager(m, b, id);
    });
  }
  investigation(b: string, u: AuthUser, id: string, d: any) {
    return this.db
      .query(
        `UPDATE inventory_variance_sessions SET status='UNDER_INVESTIGATION',investigated_by=$2,notes=coalesce($3,notes),updated_at=now() WHERE business_id=$1 AND id=$4 RETURNING *`,
        [b, u.sub, d.notes ?? null, id],
      )
      .then((r) => {
        if (!r[0]) throw new NotFoundException('Variance session not found');
        return r[0];
      });
  }
  updateLine(b: string, id: string, d: any) {
    return this.db
      .query(
        `UPDATE inventory_variance_lines l SET possible_cause=coalesce($3::inventory_variance_cause,possible_cause),investigation_notes=coalesce($4,investigation_notes),resolution_type=coalesce($5::inventory_variance_resolution,resolution_type),updated_at=now() FROM inventory_variance_sessions s WHERE l.id=$2 AND l.variance_session_id=s.id AND s.business_id=$1 RETURNING l.*`,
        [
          b,
          id,
          d.possibleCause ?? null,
          d.investigationNotes ?? null,
          d.resolutionType ?? null,
        ],
      )
      .then((r) => {
        if (!r[0]) throw new NotFoundException('Variance line not found');
        return r[0];
      });
  }
  resolveLine(b: string, id: string, d: any) {
    return this.db
      .query(
        `UPDATE inventory_variance_lines l SET resolution_type=$3::inventory_variance_resolution,resolution_document_type=$4,resolution_document_id=$5,updated_at=now() FROM inventory_variance_sessions s WHERE l.id=$2 AND l.variance_session_id=s.id AND s.business_id=$1 RETURNING l.*`,
        [b, id, d.resolutionType, d.documentType ?? null, d.documentId ?? null],
      )
      .then((r) => {
        if (!r[0]) throw new NotFoundException('Variance line not found');
        return r[0];
      });
  }
  async resolve(b: string, u: AuthUser, id: string) {
    const [open] = await this.db.query(
      `SELECT 1 FROM inventory_variance_lines WHERE variance_session_id=$1 AND variance_type<>'NONE' AND resolution_type='NONE'`,
      [id],
    );
    if (open)
      throw new ConflictException('Material variance lines remain unresolved');
    const r = await this.db.query(
      `UPDATE inventory_variance_sessions SET status='RESOLVED',resolved_by=$2,resolved_at=now(),updated_at=now() WHERE business_id=$1 AND id=$3 RETURNING *`,
      [b, u.sub, id],
    );
    if (!r[0]) throw new NotFoundException('Variance session not found');
    return r[0];
  }
  cancel(b: string, u: AuthUser, id: string) {
    return this.db
      .query(
        `UPDATE inventory_variance_sessions SET status='CANCELLED',updated_at=now() WHERE business_id=$1 AND id=$2 AND status NOT IN('POSTED','CANCELLED') RETURNING *`,
        [b, id],
      )
      .then(async (r) => {
        if (!r[0])
          throw new ConflictException('Variance session cannot be cancelled');
        await this.audit.record({
          businessId: b,
          userId: u.sub,
          action: 'INVENTORY_VARIANCE_CANCELLED',
          module: 'INVENTORY_VARIANCE',
          entityType: 'inventory_variance_session',
          entityId: id,
          eventCategory: 'TRANSACTION',
        });
        return r[0];
      });
  }
  summary(b: string, branch: string | null) {
    return this.db.query(
      `SELECT count(*)::int sessions,coalesce(sum(total_shortage_value),0) total_shortage_value,coalesce(sum(total_overage_value),0) total_overage_value,coalesce(sum(net_variance_value),0) net_variance_value FROM inventory_variance_sessions WHERE business_id=$1 AND($2::uuid IS NULL OR branch_id=$2)`,
      [b, branch],
    );
  }
  byProduct(b: string, branch: string | null) {
    return this.db.query(
      `SELECT l.product_id,sum(l.variance_quantity) variance_quantity,sum(l.variance_value) variance_value FROM inventory_variance_lines l JOIN inventory_variance_sessions s ON s.id=l.variance_session_id WHERE s.business_id=$1 AND($2::uuid IS NULL OR s.branch_id=$2) GROUP BY l.product_id ORDER BY abs(sum(l.variance_value)) DESC`,
      [b, branch],
    );
  }
  byLocation(b: string, branch: string | null) {
    return this.db.query(
      `SELECT l.stock_location_id,sum(l.variance_value) variance_value FROM inventory_variance_lines l JOIN inventory_variance_sessions s ON s.id=l.variance_session_id WHERE s.business_id=$1 AND($2::uuid IS NULL OR s.branch_id=$2) GROUP BY l.stock_location_id`,
      [b, branch],
    );
  }
}
