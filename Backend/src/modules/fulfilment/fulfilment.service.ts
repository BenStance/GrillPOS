import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import type { TicketQueryDto } from './fulfilment.dto.js';
@Injectable()
export class FulfilmentService {
  constructor(
    private db: DataSource,
    private audit: AuditService,
  ) {}
  async stationScope(user: AuthUser): Promise<string | undefined> {
    if (user.isBusinessOwner) return undefined;
    const rows: { code: string }[] = await this.db.query(
      `SELECT DISTINCT r.code FROM user_roles ur
       JOIN roles r ON r.id=ur.role_id AND r.is_active=true
       JOIN role_permissions rp ON rp.role_id=r.id
       JOIN permissions p ON p.id=rp.permission_id AND p.code='fulfilment.tickets.view' AND p.is_active=true
       WHERE ur.business_user_id=$1 AND r.business_id=$2
         AND ur.is_active=true AND ur.revoked_at IS NULL
         AND (ur.branch_id IS NULL OR ur.branch_id=$3)`,
      [user.membershipId, user.businessId, user.branchId],
    );
    if (rows.length === 1 && rows[0].code === 'BARTENDER') return 'BAR';
    if (rows.length === 1 && rows[0].code === 'KITCHEN_STAFF') return 'KITCHEN';
    return undefined;
  }

  async assertTicketScope(user: AuthUser, id: string, line = false) {
    const station = await this.stationScope(user);
    const [ticket] = await this.db.query(
      `SELECT t.branch_id,ps.station_type FROM order_tickets t
       LEFT JOIN preparation_stations ps ON ps.id=t.preparation_station_id
       WHERE t.business_id=$1 AND
       ${line ? 't.id=(SELECT order_ticket_id FROM order_ticket_lines WHERE id=$2)' : 't.id=$2'}`,
      [user.businessId, id],
    );
    if (!ticket) throw new NotFoundException('Ticket not found');
    if (ticket.branch_id !== user.branchId ||
        (station && ticket.station_type !== station &&
          !(station === 'KITCHEN' && ticket.station_type === 'GRILL'))) {
      throw new ForbiddenException('Ticket is outside your assigned station or branch');
    }
  }

  list(b: string, branch: string, q: TicketQueryDto) {
    return this.db.query(
      `SELECT t.*,st.tab_number,sv.code table_code,sv.name table_name,
              ps.name station_name,ps.station_type,
              count(*) OVER()::int total_count,
              coalesce((SELECT json_agg(json_build_object(
                'id',tl.id,'item_name',tl.description,'quantity',tl.quantity,
                'notes',tl.notes,'status',tl.status) ORDER BY tl.created_at)
                FROM order_ticket_lines tl WHERE tl.order_ticket_id=t.id),'[]'::json) lines
       FROM order_tickets t JOIN sales_tabs st ON st.id=t.sales_tab_id
       LEFT JOIN service_tables sv ON sv.id=st.service_table_id
       LEFT JOIN preparation_stations ps ON ps.id=t.preparation_station_id
       WHERE t.business_id=$1 AND t.branch_id=$2
         AND($3::uuid IS NULL OR t.preparation_station_id=$3)
         AND($4::text IS NULL OR ps.station_type::text=$4
             OR ($4='KITCHEN' AND ps.station_type::text='GRILL'))
         AND($5::text IS NULL OR
             ($5='ACTIVE' AND t.status IN('PENDING','ACCEPTED','PREPARING','READY')) OR
             t.status::text=$5)
       ORDER BY CASE t.priority WHEN 'HIGH' THEN 0 ELSE 1 END,
                t.sent_at LIMIT $6 OFFSET $7`,
      [
        b,
        branch,
        q.stationId ?? null,
        q.station ?? null,
        q.status ?? null,
        q.limit,
        (q.page - 1) * q.limit,
      ],
    );
  }
  async get(b: string, id: string) {
    return this.ticket(this.db, b, id);
  }
  private async ticket(
    connection: Pick<DataSource | EntityManager, 'query'>,
    b: string,
    id: string,
  ) {
    const [t] = await connection.query(
      `SELECT t.*,st.tab_number,sv.code table_code,sv.name table_name,
              ps.name station_name,ps.station_type
       FROM order_tickets t
       JOIN sales_tabs st ON st.id=t.sales_tab_id
       LEFT JOIN service_tables sv ON sv.id=st.service_table_id
       LEFT JOIN preparation_stations ps ON ps.id=t.preparation_station_id
       WHERE t.id=$1 AND t.business_id=$2`,
      [id, b],
    );
    if (!t) throw new NotFoundException('Ticket not found');
    t.lines = await connection.query(
      `SELECT * FROM order_ticket_lines WHERE order_ticket_id=$1 ORDER BY created_at`,
      [id],
    );
    return t;
  }
  async aggregate(m: EntityManager, ticket: any) {
    await m.query(
      `UPDATE sales_order_lines l SET line_status=CASE tl.status WHEN 'PENDING'THEN'SENT'::sales_line_status WHEN 'PREPARING'THEN'PREPARING'::sales_line_status WHEN 'READY'THEN'READY'::sales_line_status WHEN 'COMPLETED'THEN'SERVED'::sales_line_status ELSE'CANCELLED'::sales_line_status END,updated_at=now()FROM order_ticket_lines tl WHERE tl.order_ticket_id=$1 AND l.id=tl.sales_order_line_id`,
      [ticket.id],
    );
    await m.query(
      `UPDATE sales_orders o SET status=CASE WHEN NOT EXISTS(SELECT 1 FROM sales_order_lines l WHERE l.sales_order_id=o.id AND l.line_status NOT IN('SERVED','VOIDED','CANCELLED'))THEN'SERVED'::sales_order_status WHEN NOT EXISTS(SELECT 1 FROM sales_order_lines l WHERE l.sales_order_id=o.id AND l.line_status NOT IN('READY','SERVED','VOIDED','CANCELLED'))THEN'READY'::sales_order_status WHEN EXISTS(SELECT 1 FROM sales_order_lines l WHERE l.sales_order_id=o.id AND l.line_status='PREPARING')THEN'IN_PREPARATION'::sales_order_status ELSE o.status END,updated_at=now()WHERE id=$1`,
      [ticket.sales_order_id],
    );
  }
  async transition(b: string, id: string, u: string, target: string) {
    return this.db.transaction(async (m) => {
      const [t] = await m.query(
        `SELECT * FROM order_tickets WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!t) throw new NotFoundException('Ticket not found');
      const allowed: Record<string, string> = {
        ACCEPTED: 'PENDING',
        PREPARING: 'ACCEPTED',
        READY: 'PREPARING',
        COMPLETED: 'READY',
      };
      if (t.status === target) return t;
      if (allowed[target] !== t.status)
        throw new ConflictException(
          `Invalid Ticket transition ${t.status} to ${target}`,
        );
      const stamp =
        target === 'ACCEPTED'
          ? 'accepted_at'
          : target === 'PREPARING'
            ? 'started_at'
            : target === 'READY'
              ? 'ready_at'
              : 'completed_at';
      await m.query(
        `UPDATE order_tickets SET status=$2::ticket_status,${stamp}=now(),
           accepted_by=CASE WHEN $2='ACCEPTED' THEN $3 ELSE accepted_by END,
           completed_by=CASE WHEN $2='COMPLETED' THEN $3 ELSE completed_by END,
           version=version+1,updated_at=now()
         WHERE id=$1`,
        [id, target, u],
      );
      const lineTarget = target === 'ACCEPTED' ? 'PENDING' : target;
      await m.query(
        `UPDATE order_ticket_lines SET status=$2::ticket_line_status,started_at=CASE WHEN $2='PREPARING'THEN now()ELSE started_at END,ready_at=CASE WHEN $2='READY'THEN now()ELSE ready_at END,completed_at=CASE WHEN $2='COMPLETED'THEN now()ELSE completed_at END,updated_at=now()WHERE order_ticket_id=$1 AND status<>'CANCELLED'`,
        [id, lineTarget],
      );
      await this.aggregate(m, t);
      if (target === 'COMPLETED') {
        await this.audit.record(
          {
            businessId: b,
            branchId: t.branch_id,
            userId: u,
            action: 'FULFILMENT_TICKET_COMPLETED',
            module: 'FULFILMENT',
            entityType: 'order_ticket',
            entityId: id,
            entityReference: t.ticket_number,
            eventCategory: 'TRANSACTION',
            oldValues: { status: t.status },
            newValues: { status: target },
          },
          m,
        );
      }
      return this.ticket(m, b, id);
    });
  }
  async line(b: string, id: string, status: string) {
    return this.db.transaction(async (m) => {
      const [l] = await m.query(
        `SELECT tl.*,t.business_id,t.sales_order_id,t.id ticket_id FROM order_ticket_lines tl JOIN order_tickets t ON t.id=tl.order_ticket_id WHERE tl.id=$1 AND t.business_id=$2 FOR UPDATE OF tl,t`,
        [id, b],
      );
      if (!l) throw new NotFoundException('Ticket Line not found');
      const allowed: Record<string, string[]> = {
        PREPARING: ['PENDING'],
        READY: ['PREPARING'],
        COMPLETED: ['READY'],
        CANCELLED: ['PENDING'],
      };
      if (!allowed[status]?.includes(l.status))
        throw new ConflictException('Invalid Ticket Line transition');
      const [r] = await m.query(
        `UPDATE order_ticket_lines SET status=$2::ticket_line_status,started_at=CASE WHEN $2='PREPARING'THEN now()ELSE started_at END,ready_at=CASE WHEN $2='READY'THEN now()ELSE ready_at END,completed_at=CASE WHEN $2='COMPLETED'THEN now()ELSE completed_at END,updated_at=now()WHERE id=$1 RETURNING *`,
        [id, status],
      );
      await this.aggregate(m, {
        id: l.ticket_id,
        sales_order_id: l.sales_order_id,
      });
      return r;
    });
  }
  async cancel(b: string, id: string, userId: string, reason?: string) {
    return this.db.transaction(async (m) => {
      const [t] = await m.query(
        `SELECT * FROM order_tickets WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!t) throw new NotFoundException('Ticket not found');
      if (!['PENDING', 'ACCEPTED'].includes(t.status))
        throw new ConflictException('Ticket can no longer be cancelled');
      await m.query(
        `UPDATE order_tickets SET status='CANCELLED',updated_at=now()
         WHERE id=$1`,
        [id],
      );
      await m.query(
        `UPDATE order_ticket_lines SET status='CANCELLED',updated_at=now()
         WHERE order_ticket_id=$1`,
        [id],
      );
      await this.aggregate(m, t);
      await this.audit.record(
        {
          businessId: b,
          branchId: t.branch_id,
          userId,
          action: 'FULFILMENT_TICKET_CANCELLED',
          module: 'FULFILMENT',
          entityType: 'order_ticket',
          entityId: id,
          entityReference: t.ticket_number,
          eventCategory: 'TRANSACTION',
          severity: 'WARNING',
          reason,
          oldValues: { status: t.status },
          newValues: { status: 'CANCELLED' },
        },
        m,
      );
      return { status: 'CANCELLED' };
    });
  }
}
