import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type {
  CashMovementDto,
  CloseShiftDto,
  ShiftQueryDto,
  ShiftPaymentsQueryDto,
} from './shifts.dto.js';
import { AuditService } from '../audit/audit.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import { AccountingService } from '../accounting/accounting.service.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
@Injectable()
export class ShiftsService {
  constructor(
    private db: DataSource,
    private audit: AuditService,
    private numbers: NumberSequencesService,
    private accounting: AccountingService,
  ) {}
  async next(m: EntityManager, b: string, branch: string, type: string) {
    let number = await this.numbers.nextIfConfigured(m, b, branch, type);
    if (!number && type === 'CASHIER_SHIFT') {
      // Older/demo tenants can exist without the operational defaults. Create
      // the safe business-wide sequence on first use; the unique expression
      // index prevents duplicates if two tills open concurrently.
      await m.query(
        `INSERT INTO number_sequences(
           business_id,branch_id,document_type,prefix,padding
         ) VALUES($1,NULL,'CASHIER_SHIFT','SFT-',6)
         ON CONFLICT DO NOTHING`,
        [b],
      );
      number = await this.numbers.nextIfConfigured(m, b, branch, type);
    }
    if (!number)
      throw new UnprocessableEntityException(
        `${type} number sequence is not configured`,
      );
    return number;
  }
  private has(user: AuthUser, permission: string) {
    return user.permissions?.includes(permission) === true;
  }
  private async authorizedShift(
    b: string,
    branch: string,
    user: AuthUser,
    id: string,
    action: 'view' | 'operate' | 'close',
    manager = this.db.manager,
  ) {
    const [shift] = await manager.query(
      `SELECT * FROM cashier_shifts
       WHERE id=$1 AND business_id=$2 AND branch_id=$3`,
      [id, b, branch],
    );
    if (!shift) throw new NotFoundException('Shift not found');
    // These routes permit either own or branch-wide access, so they cannot use
    // a single @Permissions decorator. Resolve permissions here when the guard
    // did not need to populate them for an undecorated route.
    if (!user.permissions) {
      if (!user.membershipId || user.businessId !== b)
        throw new ForbiddenException('Business context required');
      const rows = await manager.query(
        `SELECT DISTINCT p.code
         FROM user_roles ur
         JOIN roles r ON r.id=ur.role_id AND r.business_id=$2 AND r.is_active=true
         JOIN role_permissions rp ON rp.role_id=r.id
         JOIN permissions p ON p.id=rp.permission_id AND p.is_active=true
         WHERE ur.business_user_id=$1 AND ur.is_active=true
           AND ur.revoked_at IS NULL
           AND (ur.branch_id IS NULL OR ur.branch_id=$3)`,
        [user.membershipId, b, branch],
      );
      user.permissions = rows.map((row: { code: string }) => row.code);
    }
    const own = shift.user_id === user.sub;
    const allowed =
      action === 'view'
        ? (own && this.has(user, 'shifts.view_own')) ||
          this.has(user, 'shifts.view_all')
        : action === 'close'
          ? (own && this.has(user, 'shifts.close_own')) ||
            this.has(user, 'shifts.close_any')
          : own || this.has(user, 'shifts.close_any');
    if (!allowed)
      throw new ForbiddenException('You cannot operate this cashier shift');
    return shift;
  }
  private async detail(b: string, branch: string, id: string) {
    const [shift] = await this.db.query(
      `SELECT s.*,br.name branch_name,
              concat_ws(' ',u.first_name,u.last_name) cashier_name,
              u.first_name cashier_first_name,u.last_name cashier_last_name
       FROM cashier_shifts s
       JOIN branches br ON br.id=s.branch_id
       JOIN users u ON u.id=s.user_id
       WHERE s.id=$1 AND s.business_id=$2 AND s.branch_id=$3`,
      [id, b, branch],
    );
    if (!shift) throw new NotFoundException('Shift not found');
    const paymentSummaries = await this.db.query(
      `SELECT ps.payment_method_id,pm.code,pm.name,ps.expected_amount,
              ps.counted_amount,ps.variance_amount
       FROM shift_payment_summaries ps
       JOIN payment_methods pm ON pm.id=ps.payment_method_id
       WHERE ps.cashier_shift_id=$1 ORDER BY pm.name`,
      [id],
    );
    return { ...shift, paymentSummaries };
  }
  async open(
    b: string,
    branch: string,
    u: string,
    float: number,
    idempotencyKey?: string,
  ) {
    return this.db.transaction(async (m) => {
      if (idempotencyKey) {
        const [existing] = await m.query(
          `SELECT * FROM cashier_shifts
           WHERE business_id=$1 AND opening_idempotency_key=$2`,
          [b, idempotencyKey],
        );
        if (existing) return existing;
      }
      const [br] = await m.query(
        `SELECT id FROM branches WHERE id=$1 AND business_id=$2 AND status='ACTIVE'`,
        [branch, b],
      );
      if (!br) throw new NotFoundException('Active Branch not found');
      const [old] = await m.query(
        `SELECT id FROM cashier_shifts WHERE business_id=$1 AND branch_id=$2 AND user_id=$3 AND status IN('OPEN','CLOSING')FOR UPDATE`,
        [b, branch, u],
      );
      if (old) throw new ConflictException('User already has an open Shift');
      const n = await this.next(m, b, branch, 'CASHIER_SHIFT');
      const row = (
        await m.query(
          `INSERT INTO cashier_shifts(
             business_id,branch_id,user_id,shift_number,opening_float,
             expected_cash,opened_by,opening_idempotency_key
           )VALUES($1,$2,$3,$4,$5,$5,$3,$6)RETURNING *`,
          [b, branch, u, n, float, idempotencyKey ?? null],
        )
      )[0];
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u,
          action: 'CASHIER_SHIFT_OPENED',
          module: 'SHIFTS',
          entityType: 'CashierShift',
          entityId: row.id,
          entityReference: row.shift_number,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return row;
    });
  }
  async current(b: string, branch: string, u: string) {
    const [r] = await this.db.query(
      `SELECT * FROM cashier_shifts WHERE business_id=$1 AND branch_id=$2 AND user_id=$3 AND status IN('OPEN','CLOSING')ORDER BY opened_at DESC LIMIT 1`,
      [b, branch, u],
    );
    if (!r) throw new NotFoundException('No open Shift');
    return { ...r, ...(await this.previewWith(this.db.manager, b, r.id)) };
  }
  list(b: string, branch: string, q: ShiftQueryDto) {
    return this.db.query(
      `SELECT s.*,br.name branch_name,
              concat_ws(' ',u.first_name,u.last_name) cashier_name,
              u.first_name cashier_first_name,u.last_name cashier_last_name
       FROM cashier_shifts s
       JOIN branches br ON br.id=s.branch_id
       JOIN users u ON u.id=s.user_id
       WHERE s.business_id=$1 AND s.branch_id=$2
         AND($3::text IS NULL OR s.status::text=$3)
       ORDER BY s.opened_at DESC LIMIT $4 OFFSET $5`,
      [b, branch, q.status ?? null, q.limit, (q.page - 1) * q.limit],
    );
  }
  async get(b: string, branch: string, user: AuthUser, id: string) {
    await this.authorizedShift(b, branch, user, id, 'view');
    return this.detail(b, branch, id);
  }
  async movements(b: string, branch: string, user: AuthUser, id: string) {
    await this.authorizedShift(b, branch, user, id, 'view');
    return this.db.query(
      `SELECT cm.*,concat_ws(' ',u.first_name,u.last_name) recorded_by_name
       FROM cash_movements cm
       JOIN cashier_shifts s ON s.id=cm.cashier_shift_id
       JOIN users u ON u.id=cm.created_by
       WHERE cm.cashier_shift_id=$1 AND cm.business_id=$2
         AND cm.branch_id=$3 ORDER BY cm.created_at DESC`,
      [id, b, branch],
    );
  }
  async payments(
    b: string,
    branch: string,
    user: AuthUser,
    id: string,
    q: ShiftPaymentsQueryDto,
  ) {
    await this.authorizedShift(b, branch, user, id, 'view');
    const [items, countRows] = await Promise.all([
      this.db.query(
        `SELECT op.id, op.received_at, op.amount, op.tendered_amount,
                op.change_amount, op.status, op.payment_reference,
                pm.code payment_method_code, pm.name payment_method_name,
                st.tab_number, concat_ws(' ', u.first_name, u.last_name) received_by_name
         FROM order_payments op
         JOIN payment_methods pm ON pm.id=op.payment_method_id
         JOIN sales_tabs st ON st.id=op.sales_tab_id
         JOIN users u ON u.id=op.received_by
         WHERE op.cashier_shift_id=$1 AND op.business_id=$2 AND op.branch_id=$3
         ORDER BY op.received_at DESC, op.id DESC LIMIT $4 OFFSET $5`,
        [id, b, branch, q.limit, (q.page - 1) * q.limit],
      ),
      this.db.query(
        `SELECT count(*)::int total FROM order_payments
         WHERE cashier_shift_id=$1 AND business_id=$2 AND branch_id=$3`,
        [id, b, branch],
      ),
    ]);
    const total = countRows[0]?.total ?? 0;
    return {
      items,
      pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
    };
  }
  async expected(m: EntityManager, b: string, id: string) {
    const [s] = await m.query(
      `SELECT * FROM cashier_shifts WHERE id=$1 AND business_id=$2`,
      [id, b],
    );
    if (!s) throw new NotFoundException('Shift not found');
    const [p] = await m.query(
      `SELECT coalesce(sum(op.amount)FILTER(WHERE pm.is_cash AND op.status='COMPLETED'),0)cash_sales,coalesce(sum(op.amount)FILTER(WHERE op.status='COMPLETED'),0)total_sales FROM order_payments op JOIN payment_methods pm ON pm.id=op.payment_method_id WHERE op.cashier_shift_id=$1`,
      [id],
    );
    const [c] = await m.query(
      `SELECT coalesce(sum(amount)FILTER(WHERE movement_type='CASH_IN'),0)cash_in,coalesce(sum(amount)FILTER(WHERE movement_type='CASH_OUT'),0)cash_out,coalesce(sum(amount)FILTER(WHERE movement_type='CASH_DROP'),0)cash_drop FROM cash_movements WHERE cashier_shift_id=$1`,
      [id],
    );
    const [e] = await m.query(
      `SELECT coalesce(sum(amount),0)total FROM expenses WHERE cashier_shift_id=$1 AND status='POSTED'`,
      [id],
    );
    const [x] = await m.query(
      `SELECT round($1::numeric+$2::numeric+$3::numeric-$4::numeric-$5::numeric,2)expected`,
      [s.opening_float, p.cash_sales, c.cash_in, c.cash_out, c.cash_drop],
    );
    return {
      shift: s,
      totalSales: p.total_sales,
      cashSales: p.cash_sales,
      totalExpenses: e.total,
      cashIn: c.cash_in,
      cashOut: c.cash_out,
      cashDrops: c.cash_drop,
      expectedCash: x.expected,
    };
  }
  async movement(
    b: string,
    branch: string,
    user: AuthUser,
    id: string,
    d: CashMovementDto,
    idempotencyKey?: string,
  ) {
    const movement = await this.db.transaction(async (m) => {
      if (idempotencyKey) {
        const [existing] = await m.query(
          `SELECT * FROM cash_movements
           WHERE business_id=$1 AND idempotency_key=$2`,
          [b, idempotencyKey],
        );
        if (existing) return existing;
      }
      await this.authorizedShift(
        b,
        branch,
        user,
        id,
        'operate',
        m,
      );
      const [s] = await m.query(
        `SELECT * FROM cashier_shifts
         WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND status='OPEN'
         FOR UPDATE`,
        [id, b, branch],
      );
      if (!s) throw new ConflictException('Open Shift not found');
      if (d.movementType !== 'CASH_IN') {
        const x = await this.expected(m, b, id);
        if (Number(x.expectedCash) < d.amount)
          throw new UnprocessableEntityException(
            'Cash movement exceeds expected cash',
          );
      }
      const row = (
        await m.query(
          `INSERT INTO cash_movements(
             business_id,branch_id,cashier_shift_id,movement_type,amount,
             reason,created_by,idempotency_key
           )VALUES($1,$2,$3,$4::cash_movement_type,$5,$6,$7,$8)RETURNING *`,
          [
            b,
            s.branch_id,
            id,
            d.movementType,
            d.amount,
            d.reason.trim(),
            user.sub,
            idempotencyKey ?? null,
          ],
        )
      )[0];
      await this.audit.record(
        {
          businessId: b,
          branchId: s.branch_id,
          userId: user.sub,
          action: 'CASH_MOVEMENT_RECORDED',
          module: 'SHIFTS',
          entityType: 'CashMovement',
          entityId: row.id,
          eventCategory: 'TRANSACTION',
          metadata: { type: d.movementType, amount: d.amount },
        },
        m,
      );
      return row;
    });
    // Drawer additions/removals are transfers to or from petty cash; a cash
    // drop moves funds into the bank. Purchases must use Expenses instead.
    const accounts = movement.movement_type === 'CASH_IN' ? ['1100', '1110'] : movement.movement_type === 'CASH_DROP' ? ['1120', '1100'] : ['1110', '1100'];
    await this.accounting.postOperational(b, branch, user.sub, {
      sourceModule: 'SHIFTS', sourceDocumentType: 'CASH_MOVEMENT', sourceDocumentId: movement.id,
      sourceDocumentNumber: id, postingDate: new Date(movement.created_at).toISOString().slice(0, 10),
      description: `${movement.movement_type}: ${movement.reason}`,
      debitAccountNumber: accounts[0], creditAccountNumber: accounts[1], amount: Number(movement.amount),
    });
    return movement;
  }
  async preview(b: string, branch: string, user: AuthUser, id: string) {
    const shift = await this.authorizedShift(b, branch, user, id, 'close');
    if (shift.status !== 'OPEN')
      throw new ConflictException('Only an open shift can be closed');
    return this.db.transaction((m) => this.previewWith(m, b, id));
  }
  async previewWith(m: EntityManager, b: string, id: string) {
    const x = await this.expected(m, b, id);
    const methods = await m.query(
      `SELECT pm.id payment_method_id,pm.code,pm.name,
              coalesce(sum(op.amount) FILTER (WHERE op.status='COMPLETED'),0) expected_amount
       FROM payment_methods pm
       LEFT JOIN order_payments op ON op.payment_method_id=pm.id AND op.cashier_shift_id=$1
       WHERE pm.is_active AND (pm.business_id IS NULL OR pm.business_id=$2)
       GROUP BY pm.id
       HAVING pm.is_cash OR coalesce(sum(op.amount) FILTER (WHERE op.status='COMPLETED'),0) <> 0
       ORDER BY pm.name`,
      [id, b],
    );
    const paymentSummaries = methods.map((method: Record<string, unknown>) =>
      method.code === 'CASH'
        ? { ...method, expected_amount: x.expectedCash }
        : method,
    );
    return { ...x, paymentSummaries };
  }
  async close(
    b: string,
    branch: string,
    user: AuthUser,
    id: string,
    d: CloseShiftDto,
    idempotencyKey?: string,
  ) {
    await this.db.transaction('SERIALIZABLE', async (m) => {
      await this.authorizedShift(b, branch, user, id, 'close', m);
      const [s] = await m.query(
        `SELECT * FROM cashier_shifts
         WHERE id=$1 AND business_id=$2 AND branch_id=$3 FOR UPDATE`,
        [id, b, branch],
      );
      if (!s) throw new NotFoundException('Shift not found');
      if (s.status === 'CLOSED') {
        if (idempotencyKey && s.closing_idempotency_key === idempotencyKey)
          return s;
        throw new ConflictException('Shift is already closed');
      }
      if (s.status !== 'OPEN')
        throw new ConflictException('Shift is already closing');
      const p = await this.previewWith(m, b, id);
      const expectedIds = new Set(
        p.paymentSummaries.map((method: { payment_method_id: string }) =>
          method.payment_method_id,
        ),
      );
      const submittedIds = d.paymentCounts.map((count) => count.paymentMethodId);
      if (
        submittedIds.length !== expectedIds.size ||
        new Set(submittedIds).size !== submittedIds.length ||
        submittedIds.some((methodId) => !expectedIds.has(methodId))
      )
        throw new UnprocessableEntityException(
          'Submit exactly one count for every payment method in the current closing preview',
        );
      for (const expected of p.paymentSummaries) {
        const counted = d.paymentCounts.find(
          (count) => count.paymentMethodId === expected.payment_method_id,
        )?.countedAmount;
        if (counted === undefined)
          throw new UnprocessableEntityException(
            `Count required for ${expected.name}`,
          );
        // PostgreSQL numeric values arrive as decimal strings. Compare cents
        // exactly so a float-rounding artefact cannot permit a variance.
        const cents = (value: string | number) => {
          const raw = String(value);
          if (!/^\d+(?:\.\d{1,2})?$/.test(raw))
            throw new UnprocessableEntityException('Invalid counted amount');
          const [whole, fraction = ''] = raw.split('.');
          return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
        };
        if (cents(counted) !== cents(expected.expected_amount))
          throw new UnprocessableEntityException(
            `${expected.name} counted amount must match the expected amount before closing`,
          );
      }
      await m.query(
        `UPDATE cashier_shifts SET status='CLOSING',version=version+1 WHERE id=$1`,
        [id],
      );
      await m.query(
        `DELETE FROM shift_payment_summaries WHERE cashier_shift_id=$1`,
        [id],
      );
      for (const expected of p.paymentSummaries) {
        const counted = d.paymentCounts.find(
          (x) => x.paymentMethodId === expected.payment_method_id,
        )?.countedAmount;
        if (counted === undefined)
          throw new UnprocessableEntityException(
            `Count required for ${expected.name}`,
          );
        await m.query(
          `INSERT INTO shift_payment_summaries(cashier_shift_id,payment_method_id,expected_amount,counted_amount,variance_amount)VALUES($1,$2,$3,$4,round($4::numeric-$3::numeric,2))`,
          [id, expected.payment_method_id, expected.expected_amount, counted],
        );
      }
      const cash = p.paymentSummaries.find((x: any) => x.code === 'CASH');
      const countedCash =
        d.paymentCounts.find(
          (x) => x.paymentMethodId === cash?.payment_method_id,
        )?.countedAmount ?? 0;
      const row = (
        await m.query(
          `UPDATE cashier_shifts SET status='CLOSED',closed_at=now(),closed_by=$2,
             expected_cash=$3,counted_cash=$4,
             cash_variance=round($4::numeric-$3::numeric,2),total_sales=$5,
             total_expenses=$6,total_cash_drops=$7,closing_notes=$8,
             closing_idempotency_key=$9,version=version+1,updated_at=now()
           WHERE id=$1 RETURNING *`,
          [
            id,
            user.sub,
            p.expectedCash,
            countedCash,
            p.totalSales,
            p.totalExpenses,
            p.cashDrops,
            d.closingNotes,
            idempotencyKey ?? null,
          ],
        )
      )[0];
      await this.audit.record(
        {
          businessId: b,
          branchId: s.branch_id,
          userId: user.sub,
          action: 'CASHIER_SHIFT_CLOSED',
          module: 'SHIFTS',
          entityType: 'CashierShift',
          entityId: id,
          entityReference: s.shift_number,
          eventCategory: 'TRANSACTION',
          severity: row.cash_variance === '0.00' ? 'INFO' : 'WARNING',
          metadata: {
            expectedCash: p.expectedCash,
            countedCash,
            cashVariance: row.cash_variance,
          },
        },
        m,
      );
      return row;
    });
    return this.detail(b, branch, id);
  }
}
