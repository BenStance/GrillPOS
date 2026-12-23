import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type {
  CategoryDto,
  ExpenseDto,
  ExpenseQueryDto,
} from './expenses.dto.js';
import { AuditService } from '../audit/audit.service.js';
import { AccountingService } from '../accounting/accounting.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
@Injectable()
export class ExpensesService {
  constructor(
    private db: DataSource,
    private audit: AuditService,
    private accounting: AccountingService,
    private numbers: NumberSequencesService,
  ) {}
  categories(b: string) {
    return this.db.query(
      `SELECT * FROM expense_categories WHERE business_id=$1 AND deleted_at IS NULL ORDER BY name`,
      [b],
    );
  }
  async category(b: string, d: CategoryDto, id?: string) {
    if (id) {
      const [old] = await this.db.query(`SELECT code FROM expense_categories WHERE id=$1 AND business_id=$2`, [id, b]);
      const [r] = await this.db.query(
        `UPDATE expense_categories SET code=upper($3),name=$4,description=$5,requires_reference=$6,updated_at=now()WHERE id=$1 AND business_id=$2 RETURNING *`,
        [id, b, d.code ?? old?.code, d.name, d.description, d.requiresReference ?? false],
      );
      if (!r) throw new NotFoundException('Expense Category not found');
      return r;
    }
    return this.db.transaction(async (m) => {
      const code = await this.numbers.nextIfConfigured(m, b, null, 'EXPENSE_CATEGORY') ?? d.code;
      if (!code) throw new UnprocessableEntityException('Expense category code is required when no number series is configured');
      return (
      await m.query(
        `INSERT INTO expense_categories(business_id,code,name,description,requires_reference)VALUES($1,upper($2),$3,$4,$5)RETURNING *`,
        [b, code, d.name, d.description, d.requiresReference ?? false],
      )
    )[0];
    });
  }
  async categoryStatus(b: string, id: string, v: boolean) {
    const [r] = await this.db.query(
      `UPDATE expense_categories SET is_active=$3,updated_at=now()WHERE id=$1 AND business_id=$2 RETURNING *`,
      [id, b, v],
    );
    if (!r) throw new NotFoundException('Expense Category not found');
    return r;
  }
  list(b: string, branch: string, q: ExpenseQueryDto) {
    return this.db.query(
      `SELECT e.*,ec.name category_name,pm.name payment_method_name FROM expenses e JOIN expense_categories ec ON ec.id=e.expense_category_id JOIN payment_methods pm ON pm.id=e.payment_method_id WHERE e.business_id=$1 AND e.branch_id=$2 AND($3::text IS NULL OR e.status::text=$3)ORDER BY expense_date DESC LIMIT $4 OFFSET $5`,
      [b, branch, q.status ?? null, q.limit, (q.page - 1) * q.limit],
    );
  }
  async get(b: string, id: string) {
    const [r] = await this.db.query(
      `SELECT * FROM expenses WHERE id=$1 AND business_id=$2`,
      [id, b],
    );
    if (!r) throw new NotFoundException('Expense not found');
    return r;
  }
  async next(m: EntityManager, b: string, branch: string) {
    const number = await this.numbers.nextIfConfigured(m, b, branch, 'EXPENSE');
    if (!number)
      throw new UnprocessableEntityException(
        'EXPENSE number sequence is not configured',
      );
    return number;
  }
  async validate(m: EntityManager, b: string, branch: string, d: ExpenseDto) {
    const [c] = await m.query(
      `SELECT * FROM expense_categories WHERE id=$1 AND business_id=$2 AND is_active AND deleted_at IS NULL`,
      [d.expenseCategoryId, b],
    );
    const [pm] = await m.query(
      `SELECT * FROM payment_methods WHERE id=$1 AND is_active AND(business_id IS NULL OR business_id=$2)`,
      [d.paymentMethodId, b],
    );
    if (!c || !pm)
      throw new UnprocessableEntityException(
        'Expense Category or Payment Method is invalid',
      );
    if ((c.requires_reference || pm.requires_reference) && !d.paymentReference)
      throw new UnprocessableEntityException('Payment reference is required');
    if (pm.is_cash) {
      if (!d.cashierShiftId)
        throw new UnprocessableEntityException(
          'Cash Expense requires a Cashier Shift',
        );
      const [s] = await m.query(
        `SELECT * FROM cashier_shifts WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND status='OPEN'`,
        [d.cashierShiftId, b, branch],
      );
      if (!s)
        throw new UnprocessableEntityException('Open Cashier Shift not found');
    }
    return pm;
  }
  async create(b: string, branch: string, u: string, d: ExpenseDto) {
    return this.db.transaction(async (m) => {
      await this.validate(m, b, branch, d);
      const n = await this.next(m, b, branch);
      const row = (
        await m.query(
          `INSERT INTO expenses(business_id,branch_id,expense_category_id,cashier_shift_id,payment_method_id,document_number,expense_date,description,amount,payment_reference,notes,created_by)VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)RETURNING *`,
          [
            b,
            branch,
            d.expenseCategoryId,
            d.cashierShiftId,
            d.paymentMethodId,
            n,
            d.expenseDate,
            d.description,
            d.amount,
            d.paymentReference,
            d.notes,
            u,
          ],
        )
      )[0];
      return row;
    });
  }
  async update(b: string, id: string, d: ExpenseDto) {
    const old = await this.get(b, id);
    if (old.status !== 'DRAFT')
      throw new ConflictException('Only a DRAFT Expense may be edited');
    return this.db.transaction(async (m) => {
      await this.validate(m, b, old.branch_id, d);
      const row = (
        await m.query(
          `UPDATE expenses SET expense_category_id=$3,cashier_shift_id=$4,payment_method_id=$5,expense_date=$6,description=$7,amount=$8,payment_reference=$9,notes=$10,updated_at=now()WHERE id=$1 AND business_id=$2 AND status='DRAFT'RETURNING *`,
          [
            id,
            b,
            d.expenseCategoryId,
            d.cashierShiftId,
            d.paymentMethodId,
            d.expenseDate,
            d.description,
            d.amount,
            d.paymentReference,
            d.notes,
          ],
        )
      )[0];
      return row;
    });
  }
  async post(b: string, id: string, u: string) {
    const posted = await this.db.transaction('SERIALIZABLE', async (m) => {
      const [e] = await m.query(
        `SELECT e.*,pm.is_cash FROM expenses e JOIN payment_methods pm ON pm.id=e.payment_method_id WHERE e.id=$1 AND e.business_id=$2 FOR UPDATE OF e`,
        [id, b],
      );
      if (!e) throw new NotFoundException('Expense not found');
      if (e.status === 'POSTED') return e;
      if (e.status !== 'DRAFT')
        throw new ConflictException('Only a DRAFT Expense may be posted');
      if (e.is_cash) {
        const [s] = await m.query(
          `SELECT * FROM cashier_shifts WHERE id=$1 AND business_id=$2 AND status='OPEN'FOR UPDATE`,
          [e.cashier_shift_id, b],
        );
        if (!s) throw new ConflictException('Cashier Shift is not OPEN');
        const [available] = await m.query(
          `SELECT $2::numeric <= s.opening_float+coalesce((SELECT sum(op.amount)FROM order_payments op JOIN payment_methods pm ON pm.id=op.payment_method_id WHERE op.cashier_shift_id=s.id AND op.status='COMPLETED'AND pm.is_cash),0)+coalesce((SELECT sum(CASE WHEN movement_type='CASH_IN'THEN amount ELSE -amount END)FROM cash_movements WHERE cashier_shift_id=s.id),0)ok FROM cashier_shifts s WHERE s.id=$1`,
          [s.id, e.amount],
        );
        if (!available.ok)
          throw new UnprocessableEntityException(
            'Insufficient expected till cash',
          );
        await m.query(
          `INSERT INTO cash_movements(business_id,branch_id,cashier_shift_id,movement_type,amount,reason,reference_type,reference_id,created_by)VALUES($1,$2,$3,'CASH_OUT',$4,$5,'EXPENSE',$6,$7)`,
          [b, e.branch_id, e.cashier_shift_id, e.amount, e.description, id, u],
        );
      }
      const row = (
        await m.query(
          `UPDATE expenses SET status='POSTED',posted_by=$2,posted_at=now(),updated_at=now()WHERE id=$1 RETURNING *`,
          [id, u],
        )
      )[0];
      await this.audit.record(
        {
          businessId: b,
          branchId: e.branch_id,
          userId: u,
          action: 'EXPENSE_POSTED',
          module: 'EXPENSES',
          entityType: 'Expense',
          entityId: id,
          entityReference: e.document_number,
          eventCategory: 'TRANSACTION',
          metadata: { amount: e.amount, paymentMethodId: e.payment_method_id },
        },
        m,
      );
      return row;
    });
    await this.accounting.postOperational(b, posted.branch_id, u, {
      sourceModule: 'EXPENSES',
      sourceDocumentType: 'EXPENSE',
      sourceDocumentId: posted.id,
      sourceDocumentNumber: posted.document_number,
      postingDate: posted.expense_date,
      description: posted.description,
      debitAccountNumber: '6900',
      creditAccountNumber: posted.is_cash ? '1100' : '2100',
      amount: Number(posted.amount),
    });
    return posted;
  }
  async cancel(b: string, id: string, u: string, reason: string) {
    const cancelled = await this.db.transaction(async (m) => {
      const [e] = await m.query(
        `SELECT e.*,pm.is_cash FROM expenses e JOIN payment_methods pm ON pm.id=e.payment_method_id WHERE e.id=$1 AND e.business_id=$2 FOR UPDATE OF e`,
        [id, b],
      );
      if (!e) throw new NotFoundException('Expense not found');
      if (e.status === 'CANCELLED') return e;
      if (e.status === 'POSTED' && e.is_cash) {
        const [s] = await m.query(
          `SELECT id FROM cashier_shifts WHERE id=$1 AND status='OPEN'FOR UPDATE`,
          [e.cashier_shift_id],
        );
        if (!s)
          throw new ConflictException(
            'Posted Cash Expense can only be reversed during its open Shift',
          );
        await m.query(
          `INSERT INTO cash_movements(business_id,branch_id,cashier_shift_id,movement_type,amount,reason,reference_type,reference_id,created_by)VALUES($1,$2,$3,'CASH_IN',$4,$5,'EXPENSE_REVERSAL',$6,$7)`,
          [b, e.branch_id, e.cashier_shift_id, e.amount, reason, id, u],
        );
      }
      const row = (
        await m.query(
          `UPDATE expenses SET status='CANCELLED',cancelled_by=$2,cancelled_at=now(),cancellation_reason=$3,updated_at=now()WHERE id=$1 RETURNING *`,
          [id, u, reason],
        )
      )[0];
      await this.audit.record(
        {
          businessId: b,
          branchId: e.branch_id,
          userId: u,
          action: 'EXPENSE_CANCELLED',
          module: 'EXPENSES',
          entityType: 'Expense',
          entityId: id,
          entityReference: e.document_number,
          eventCategory: 'TRANSACTION',
          severity: 'WARNING',
          reason,
        },
        m,
      );
      return row;
    });
    await this.accounting.reverseOperational(b, cancelled.branch_id, u, 'EXPENSES', id, `Expense cancelled: ${reason}`);
    return cancelled;
  }
}
