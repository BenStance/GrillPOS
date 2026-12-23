import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
@Injectable()
export class AccountingService {
  constructor(
    private db: DataSource,
    private audit: AuditService,
    private notifications: NotificationsService,
    private numbers: NumberSequencesService,
  ) {}
  accounts(b: string, branch: string | null) {
    return this.db.query(
      `SELECT a.*,
              CASE WHEN a.normal_balance='CREDIT'
                   THEN coalesce(t.total_credit,0)-coalesce(t.total_debit,0)
                   ELSE coalesce(t.total_debit,0)-coalesce(t.total_credit,0)
              END::numeric current_balance
       FROM chart_of_accounts a
       LEFT JOIN (
         SELECT account_id,
                sum(debit_amount)::numeric total_debit,
                sum(credit_amount)::numeric total_credit
         FROM general_ledger_entries
         WHERE business_id=$1 AND ($2::uuid IS NULL OR branch_id=$2)
         GROUP BY account_id
       ) t ON t.account_id=a.id
       WHERE a.business_id=$1 AND a.deleted_at IS NULL
       ORDER BY a.display_order,a.account_number`,
      [b, branch],
    );
  }
  account(b: string, id: string) {
    return this.db
      .query(`SELECT * FROM chart_of_accounts WHERE business_id=$1 AND id=$2`, [
        b,
        id,
      ])
      .then((r) => {
        if (!r[0]) throw new NotFoundException('Account not found');
        return r[0];
      });
  }
  async createAccount(b: string, u: AuthUser, d: any) {
    if (
      !d.accountNumber ||
      !d.name ||
      !d.accountClass ||
      !d.accountType ||
      !d.normalBalance
    )
      throw new BadRequestException(
        'accountNumber, name, accountClass, accountType and normalBalance are required',
      );
    const [r] = await this.db.query(
      `INSERT INTO chart_of_accounts(business_id,account_number,name,description,account_class,account_type,parent_account_id,normal_balance,is_heading,is_control_account,statement_section) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        b,
        d.accountNumber,
        d.name,
        d.description ?? null,
        d.accountClass,
        d.accountType,
        d.parentAccountId ?? null,
        d.normalBalance,
        !!d.isHeading,
        !!d.isControlAccount,
        d.statementSection ?? null,
      ],
    );
    return r;
  }
  async updateAccount(b: string, id: string, d: any) {
    const [r] = await this.db.query(
      `UPDATE chart_of_accounts SET name=coalesce($3,name),description=coalesce($4,description),statement_section=coalesce($5,statement_section),updated_at=now() WHERE business_id=$1 AND id=$2 AND deleted_at IS NULL RETURNING *`,
      [
        b,
        id,
        d.name ?? null,
        d.description ?? null,
        d.statementSection ?? null,
      ],
    );
    if (!r) throw new NotFoundException('Account not found');
    return r;
  }
  async status(b: string, id: string, active: boolean) {
    const [r] = await this.db.query(
      `UPDATE chart_of_accounts SET is_active=$3,updated_at=now() WHERE business_id=$1 AND id=$2 AND deleted_at IS NULL RETURNING *`,
      [b, id, active],
    );
    if (!r) throw new NotFoundException('Account not found');
    return r;
  }
  fiscalYears(b: string) {
    return this.db.query(
      `SELECT * FROM fiscal_years WHERE business_id=$1 ORDER BY start_date DESC`,
      [b],
    );
  }
  async createFiscalYear(b: string, d: any) {
    const [r] = await this.db.query(
      `INSERT INTO fiscal_years(business_id,name,start_date,end_date) VALUES($1,$2,$3,$4) RETURNING *`,
      [b, d.name, d.startDate, d.endDate],
    );
    return r;
  }
  periods(b: string) {
    return this.db.query(
      `SELECT p.*,f.name fiscal_year_name FROM accounting_periods p JOIN fiscal_years f ON f.id=p.fiscal_year_id WHERE p.business_id=$1 ORDER BY p.start_date DESC`,
      [b],
    );
  }
  async createPeriod(b: string, d: any) {
    const [f] = await this.db.query(
      `SELECT id FROM fiscal_years WHERE business_id=$1 AND id=$2`,
      [b, d.fiscalYearId],
    );
    if (!f) throw new NotFoundException('Fiscal year not found');
    const [overlap] = await this.db.query(
      `SELECT id FROM accounting_periods WHERE business_id=$1 AND start_date<$3 AND end_date>$2`,
      [b, d.startDate, d.endDate],
    );
    if (overlap)
      throw new ConflictException('Accounting period overlaps existing period');
    const [r] = await this.db.query(
      `INSERT INTO accounting_periods(business_id,fiscal_year_id,name,start_date,end_date) VALUES($1,$2,$3,$4,$5) RETURNING *`,
      [b, d.fiscalYearId, d.name, d.startDate, d.endDate],
    );
    return r;
  }
  async periodStatus(
    b: string,
    u: AuthUser,
    id: string,
    status: string,
    reason?: string,
  ) {
    if (!['SOFT_CLOSED', 'CLOSED', 'OPEN'].includes(status))
      throw new BadRequestException('Invalid period status');
    const [r] = await this.db.query(
      `UPDATE accounting_periods SET status=$3,closed_at=CASE WHEN $3='CLOSED' THEN now() ELSE closed_at END,closed_by=CASE WHEN $3='CLOSED' THEN $4 ELSE closed_by END,reopened_at=CASE WHEN $3='OPEN' THEN now() ELSE reopened_at END,reopened_by=CASE WHEN $3='OPEN' THEN $4 ELSE reopened_by END,reopening_reason=CASE WHEN $3='OPEN' THEN $5 ELSE reopening_reason END WHERE business_id=$1 AND id=$2 RETURNING *`,
      [b, id, status, u.sub, reason ?? null],
    );
    if (!r) throw new NotFoundException('Period not found');
    return r;
  }
  transactions(b: string, branch: string | null) {
    return this.db.query(
      `SELECT * FROM financial_transactions WHERE business_id=$1 AND ($2::uuid IS NULL OR branch_id=$2) ORDER BY posting_date DESC,created_at DESC LIMIT 200`,
      [b, branch],
    );
  }
  transaction(b: string, id: string) {
    return this.db
      .query(
        `SELECT t.*,json_agg(e ORDER BY e.id) entries FROM financial_transactions t LEFT JOIN general_ledger_entries e ON e.financial_transaction_id=t.id WHERE t.business_id=$1 AND t.id=$2 GROUP BY t.id`,
        [b, id],
      )
      .then((r) => {
        if (!r[0])
          throw new NotFoundException('Financial transaction not found');
        return r[0];
      });
  }
  async post(b: string, branch: string, u: AuthUser, d: any, operational = false) {
    if (!d.lines?.length || !d.sourceModule || !d.postingDate)
      throw new BadRequestException(
        'sourceModule, postingDate and balanced lines are required',
      );
    if (d.lines.some((l: any) => !l.accountId || !Number.isFinite(Number(l.debit ?? 0)) || !Number.isFinite(Number(l.credit ?? 0)) || Number(l.debit ?? 0) < 0 || Number(l.credit ?? 0) < 0 || (Number(l.debit ?? 0) > 0) === (Number(l.credit ?? 0) > 0)))
      throw new BadRequestException('Each journal line must have one positive debit or credit');
    const debit = d.lines.reduce(
        (x: number, l: any) => x + Number(l.debit || 0),
        0,
      ),
      credit = d.lines.reduce(
        (x: number, l: any) => x + Number(l.credit || 0),
        0,
      );
    if (debit <= 0 || Math.abs(debit - credit) > 0.001)
      throw new BadRequestException('Journal is not balanced');
    const posted = await this.db.transaction(async (m) => {
      const accountIds = [...new Set(d.lines.map((l: any) => l.accountId))];
      const [valid] = await m.query(`SELECT count(*)::int total FROM chart_of_accounts WHERE business_id=$1 AND id=ANY($2::uuid[]) AND is_active=true AND deleted_at IS NULL AND ($3::boolean OR allow_direct_posting=true) AND is_heading=false`, [b, accountIds, operational]);
      if (valid.total !== accountIds.length) throw new BadRequestException('Journal contains an invalid or non-postable account');
      const [p] = await m.query(
        `SELECT * FROM accounting_periods WHERE business_id=$1 AND $2::date BETWEEN start_date AND end_date FOR UPDATE`,
        [b, d.postingDate],
      );
      if (!p || p.status === 'CLOSED')
        throw new ConflictException('Posting period is closed or missing');
      const [existing] = await m.query(
        `SELECT * FROM financial_transactions WHERE business_id=$1 AND idempotency_key=$2`,
        [b, d.idempotencyKey ?? null],
      );
      if (existing) return existing;
      const transactionNumber = await this.numbers.nextIfConfigured(m, b, branch, 'FINANCIAL_TRANSACTION') ?? `FT-${randomUUID()}`;
      const [t] = await m.query(
        `INSERT INTO financial_transactions(business_id,branch_id,transaction_number,source_module,source_document_type,source_document_id,source_document_number,document_date,posting_date,accounting_period_id,description,total_debit,total_credit,idempotency_key,posted_by) VALUES($1,$2,$14,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12,$13) RETURNING *`,
        [
          b,
          branch,
          d.sourceModule,
          d.sourceDocumentType ?? 'JOURNAL',
          d.sourceDocumentId ?? null,
          d.sourceDocumentNumber ?? null,
          d.documentDate ?? d.postingDate,
          d.postingDate,
          p.id,
          d.description ?? 'Financial posting',
          debit,
          d.idempotencyKey ?? null,
          u.sub,
          transactionNumber,
        ],
      );
      for (const l of d.lines)
        await m.query(
          `INSERT INTO general_ledger_entries(financial_transaction_id,business_id,branch_id,account_id,posting_date,document_date,document_number,description,debit_amount,credit_amount,source_module,source_document_type,source_document_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
          [
            t.id,
            b,
            branch,
            l.accountId,
            d.postingDate,
            d.documentDate ?? d.postingDate,
            d.sourceDocumentNumber ?? null,
            l.description ?? d.description ?? 'Financial posting',
            l.debit || 0,
            l.credit || 0,
            d.sourceModule,
            d.sourceDocumentType ?? 'JOURNAL',
            d.sourceDocumentId ?? null,
          ],
        );
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u.sub,
          action: 'FINANCIAL_TRANSACTION_POSTED',
          module: 'ACCOUNTING',
          entityType: 'financial_transaction',
          entityId: t.id,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return t;
    });
    await this.notifications.emit(b, 'FINANCIAL_TRANSACTION_POSTED', posted.id, {
      message: `Financial transaction ${posted.transaction_number} posted`,
      referenceType: 'financial_transaction',
      referenceId: posted.id,
    });
    return posted;
  }
  /**
   * Posts a balanced, deterministic operational journal.  Operational modules
   * use account numbers rather than database ids so their posting rules remain
   * portable across tenant charts seeded from the standard GrillQ COA.
   */
  async postOperational(
    businessId: string,
    branchId: string,
    userId: string,
    input: {
      sourceModule: string;
      sourceDocumentType: string;
      sourceDocumentId: string;
      sourceDocumentNumber: string;
      postingDate: string;
      description: string;
      debitAccountNumber: string;
      creditAccountNumber: string;
      amount: number;
    },
  ) {
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const accounts = await this.db.query(
      `SELECT id,account_number FROM chart_of_accounts
       WHERE business_id=$1 AND deleted_at IS NULL AND is_active=true
         AND account_number = ANY($2::text[])`,
      [businessId, [input.debitAccountNumber, input.creditAccountNumber]],
    );
    const ids = new Map(
      accounts.map((account: any) => [account.account_number, account.id]),
    );
    if (
      !ids.get(input.debitAccountNumber) ||
      !ids.get(input.creditAccountNumber)
    ) {
      throw new ConflictException(
        `Required posting accounts ${input.debitAccountNumber} and ${input.creditAccountNumber} are not configured`,
      );
    }
    // Businesses are allowed to begin operating before an accountant manually
    // creates their first period. Create the calendar-year period once, rather
    // than silently dropping a financial event.
    const [period] = await this.db.query(
      `SELECT id FROM accounting_periods
       WHERE business_id=$1 AND $2::date BETWEEN start_date AND end_date`,
      [businessId, input.postingDate],
    );
    if (!period) {
      const year = new Date(`${input.postingDate}T00:00:00Z`).getUTCFullYear();
      await this.db.transaction(async (manager) => {
        const [fiscalYear] = await manager.query(
          `SELECT id FROM fiscal_years WHERE business_id=$1 AND name=$2 FOR UPDATE`,
          [businessId, `FY ${year}`],
        );
        const fiscalYearId =
          fiscalYear?.id ??
          (
            await manager.query(
              `INSERT INTO fiscal_years(business_id,name,start_date,end_date)
           VALUES($1,$2,$3,$4) RETURNING id`,
              [businessId, `FY ${year}`, `${year}-01-01`, `${year}-12-31`],
            )
          )[0].id;
        await manager.query(
          `INSERT INTO accounting_periods(business_id,fiscal_year_id,name,start_date,end_date,status)
           SELECT $1,$2,$3,$4,$5,'OPEN'
           WHERE NOT EXISTS (
             SELECT 1 FROM accounting_periods
             WHERE business_id=$1 AND $6::date BETWEEN start_date AND end_date
           )`,
          [
            businessId,
            fiscalYearId,
            `FY ${year}`,
            `${year}-01-01`,
            `${year}-12-31`,
            input.postingDate,
          ],
        );
      });
    }
    return this.post(businessId, branchId, { sub: userId } as AuthUser, {
      sourceModule: input.sourceModule,
      sourceDocumentType: input.sourceDocumentType,
      sourceDocumentId: input.sourceDocumentId,
      sourceDocumentNumber: input.sourceDocumentNumber,
      documentDate: input.postingDate,
      postingDate: input.postingDate,
      description: input.description,
      // A source document can result in only one automatic journal.
      idempotencyKey: `AUTO:${input.sourceModule}:${input.sourceDocumentId}`,
      lines: [
        {
          accountId: ids.get(input.debitAccountNumber),
          debit: amount,
          credit: 0,
          description: input.description,
        },
        {
          accountId: ids.get(input.creditAccountNumber),
          debit: 0,
          credit: amount,
          description: input.description,
        },
      ],
    }, true);
  }
  async reverseOperational(businessId: string, branchId: string, userId: string, sourceModule: string, sourceDocumentId: string, reason: string) {
    const [original] = await this.db.query(`SELECT id,source_document_number FROM financial_transactions WHERE business_id=$1 AND source_module=$2 AND source_document_id=$3 AND status='POSTED' ORDER BY created_at LIMIT 1`, [businessId, sourceModule, sourceDocumentId]);
    if (!original) return null;
    const lines = await this.db.query(`SELECT account_id,debit_amount,credit_amount FROM general_ledger_entries WHERE business_id=$1 AND financial_transaction_id=$2`, [businessId, original.id]);
    return this.post(businessId, branchId, { sub: userId } as AuthUser, {
      sourceModule: `${sourceModule}_REVERSAL`, sourceDocumentType: 'REVERSAL', sourceDocumentId,
      sourceDocumentNumber: original.source_document_number,
      postingDate: new Date().toISOString().slice(0, 10), description: reason,
      idempotencyKey: `AUTO_REV:${sourceModule}:${sourceDocumentId}`,
      lines: lines.map((line: any) => ({ accountId: line.account_id, debit: Number(line.credit_amount), credit: Number(line.debit_amount), description: reason })),
    }, true);
  }
  async postSupplierInvoice(businessId: string, branchId: string, userId: string, invoice: { id: string; document_number: string; invoice_date: string }) {
    // Legacy invoices may already have a single full-value journal. Do not
    // post a second set of lines for those documents.
    const [legacy] = await this.db.query(`SELECT id FROM financial_transactions WHERE business_id=$1 AND source_document_id=$2 AND source_document_type='SUPPLIER_INVOICE' AND source_module IN('PURCHASING','ACCOUNTS_PAYABLE') LIMIT 1`, [businessId, invoice.id]);
    if (legacy) return legacy;
    const [value] = await this.db.query(`SELECT coalesce(sum(l.line_total),0)::numeric total,coalesce(sum(l.tax_amount),0)::numeric tax,coalesce(sum(l.quantity*g.unit_cost),0)::numeric receipt_value FROM supplier_invoice_lines l LEFT JOIN goods_receipt_lines g ON g.id=l.goods_receipt_line_id WHERE l.supplier_invoice_id=$1`, [invoice.id]);
    const total = Number(value.total);
    const tax = Number(value.tax);
    const receipt = Number(value.receipt_value);
    const variance = Math.round((total - tax - receipt) * 100) / 100;
    const base = { sourceDocumentType: 'SUPPLIER_INVOICE', sourceDocumentId: invoice.id, sourceDocumentNumber: invoice.document_number, postingDate: invoice.invoice_date };
    if (receipt > 0) await this.postOperational(businessId, branchId, userId, {
      ...base, sourceModule: 'PURCHASING_INVOICE_GRNI', description: `Goods received clearing: ${invoice.document_number}`,
      debitAccountNumber: '2110', creditAccountNumber: '2100', amount: receipt,
    });
    if (variance !== 0) await this.postOperational(businessId, branchId, userId, {
      ...base, sourceModule: 'PURCHASING_INVOICE_VARIANCE', description: `Supplier price variance: ${invoice.document_number}`,
      debitAccountNumber: variance > 0 ? '5300' : '2100',
      creditAccountNumber: variance > 0 ? '2100' : '5300', amount: Math.abs(variance),
    });
    if (tax > 0) await this.postOperational(businessId, branchId, userId, {
      ...base, sourceModule: 'PURCHASING_INVOICE_TAX', description: `Input tax: ${invoice.document_number}`,
      debitAccountNumber: '1300', creditAccountNumber: '2100', amount: tax,
    });
  }
  ledger(b: string, id: string, from?: string, to?: string) {
    return this.db.query(
      `SELECT e.*,a.account_number,a.name account_name,a.account_class FROM general_ledger_entries e JOIN chart_of_accounts a ON a.id=e.account_id WHERE e.business_id=$1 AND e.account_id=$2 AND ($3::date IS NULL OR e.posting_date>=$3) AND ($4::date IS NULL OR e.posting_date<=$4) ORDER BY e.posting_date,e.created_at`,
      [b, id, from ?? null, to ?? null],
    );
  }
  async ledgerEntries(b: string, branch: string | null, filters: { accountId?: string; dateFrom?: string; dateTo?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Math.min(100000, Number(filters.page) || 1));
    const limit = Math.max(1, Math.min(100, Number(filters.limit) || 25));
    if ((filters.dateFrom && !/^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom)) || (filters.dateTo && !/^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo)) || (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo))
      throw new BadRequestException('Valid ledger date range required');
    if (filters.accountId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(filters.accountId))
      throw new BadRequestException('Valid account ID required');
    const params = [b, branch, filters.accountId ?? null, filters.dateFrom ?? null, filters.dateTo ?? null];
    const where = `e.business_id=$1 AND ($2::uuid IS NULL OR e.branch_id=$2) AND ($3::uuid IS NULL OR e.account_id=$3) AND ($4::date IS NULL OR e.posting_date >= $4) AND ($5::date IS NULL OR e.posting_date <= $5)`;
    const [count] = await this.db.query(`SELECT count(*)::int total FROM general_ledger_entries e WHERE ${where}`, params);
    const items = await this.db.query(`SELECT e.*,a.account_number,a.name account_name,a.account_class,t.transaction_number,t.status transaction_status FROM general_ledger_entries e JOIN chart_of_accounts a ON a.id=e.account_id JOIN financial_transactions t ON t.id=e.financial_transaction_id WHERE ${where} ORDER BY e.posting_date DESC,e.created_at DESC,e.id DESC LIMIT $6 OFFSET $7`, [...params, limit, (page - 1) * limit]);
    return { items, pagination: { page, limit, total: count.total, totalPages: Math.ceil(count.total / limit) } };
  }
  trial(b: string, from?: string, to?: string, branch?: string | null) {
    return this.db.query(
      `SELECT a.id,a.account_number,a.name,a.account_class,a.normal_balance,coalesce(sum(e.debit_amount),0)::numeric debit,coalesce(sum(e.credit_amount),0)::numeric credit FROM chart_of_accounts a LEFT JOIN general_ledger_entries e ON e.account_id=a.id AND ($2::date IS NULL OR e.posting_date>=$2) AND ($3::date IS NULL OR e.posting_date<=$3) AND ($4::uuid IS NULL OR e.branch_id=$4) WHERE a.business_id=$1 AND a.deleted_at IS NULL GROUP BY a.id ORDER BY a.account_number`,
      [b, from ?? null, to ?? null, branch ?? null],
    );
  }
  async incomeStatement(
    businessId: string,
    branchId: string,
    dateFrom?: string,
    dateTo?: string,
  ) {
    const to = dateTo ?? new Date().toISOString().slice(0, 10);
    const from = dateFrom ?? `${new Date(to).getUTCFullYear()}-01-01`;
    if (
      Number.isNaN(Date.parse(from)) ||
      Number.isNaN(Date.parse(to)) ||
      from > to
    )
      throw new BadRequestException(
        'A valid financial statement period is required',
      );
    const lines = await this.db.query(
      `SELECT a.id,a.account_number,a.name,a.account_class,a.statement_section,a.normal_balance,
              CASE WHEN a.normal_balance='CREDIT' THEN coalesce(sum(e.credit_amount-e.debit_amount),0)
                   ELSE coalesce(sum(e.debit_amount-e.credit_amount),0) END::numeric balance
       FROM chart_of_accounts a
       LEFT JOIN general_ledger_entries e ON e.account_id=a.id AND e.business_id=$1 AND e.branch_id=$2
         AND e.posting_date BETWEEN $3::date AND $4::date
       WHERE a.business_id=$1 AND a.deleted_at IS NULL
         AND a.account_class IN('REVENUE','COST_OF_SALES','EXPENSE')
       GROUP BY a.id ORDER BY a.display_order,a.account_number`,
      [businessId, branchId, from, to],
    );
    const total = (accountClass: string) =>
      lines
        .filter((line: any) => line.account_class === accountClass)
        .reduce((sum: number, line: any) => sum + Number(line.balance), 0);
    const revenue = total('REVENUE');
    const costOfSales = total('COST_OF_SALES');
    const expenses = total('EXPENSE');
    return {
      dateFrom: from,
      dateTo: to,
      generatedAt: new Date().toISOString(),
      currency: 'TZS',
      lines,
      totals: {
        revenue,
        costOfSales,
        grossProfit: revenue - costOfSales,
        expenses,
        netProfit: revenue - costOfSales - expenses,
      },
    };
  }
  async balanceSheet(businessId: string, branchId: string, asOf?: string) {
    const cutOff = asOf ?? new Date().toISOString().slice(0, 10);
    if (Number.isNaN(Date.parse(cutOff)))
      throw new BadRequestException('A valid as-of date is required');
    const lines = await this.db.query(
      `SELECT a.id,a.account_number,a.name,a.account_class,a.statement_section,a.normal_balance,
              CASE WHEN a.normal_balance='CREDIT' THEN coalesce(sum(e.credit_amount-e.debit_amount),0)
                   ELSE coalesce(sum(e.debit_amount-e.credit_amount),0) END::numeric balance
       FROM chart_of_accounts a
       LEFT JOIN general_ledger_entries e ON e.account_id=a.id AND e.business_id=$1 AND e.branch_id=$2
         AND e.posting_date<=$3::date
       WHERE a.business_id=$1 AND a.deleted_at IS NULL
         AND a.account_class IN('ASSET','LIABILITY','EQUITY')
       GROUP BY a.id ORDER BY a.display_order,a.account_number`,
      [businessId, branchId, cutOff],
    );
    const [result] = await this.db.query(
      `SELECT coalesce(sum(CASE
               WHEN a.account_class='REVENUE' THEN e.credit_amount-e.debit_amount
               WHEN a.account_class IN('COST_OF_SALES','EXPENSE') THEN -(e.debit_amount-e.credit_amount)
               ELSE 0 END),0)::numeric current_result
       FROM general_ledger_entries e JOIN chart_of_accounts a ON a.id=e.account_id
       WHERE e.business_id=$1 AND e.branch_id=$2 AND e.posting_date<=$3::date`,
      [businessId, branchId, cutOff],
    );
    const total = (accountClass: string) =>
      lines
        .filter((line: any) => line.account_class === accountClass)
        .reduce((sum: number, line: any) => sum + Number(line.balance), 0);
    const assets = total('ASSET');
    const liabilities = total('LIABILITY');
    const equity = total('EQUITY');
    const currentResult = Number(result.current_result);
    const totalEquityAndLiabilities = liabilities + equity + currentResult;
    return {
      asOf: cutOff,
      generatedAt: new Date().toISOString(),
      currency: 'TZS',
      lines,
      totals: {
        assets,
        liabilities,
        equity,
        currentResult,
        totalEquityAndLiabilities,
        difference: assets - totalEquityAndLiabilities,
        isBalanced: Math.abs(assets - totalEquityAndLiabilities) <= 0.01,
      },
    };
  }
  async reverse(b: string, branch: string, u: AuthUser, id: string, d: any) {
    if (!d.reason) throw new BadRequestException('Reversal reason is required');
    const tx = await this.transaction(b, id);
    if (tx.status === 'REVERSED')
      throw new ConflictException('Already reversed');
    const lines = tx.entries.filter(Boolean).map((e: any) => ({
      accountId: e.account_id,
      debit: e.credit_amount,
      credit: e.debit_amount,
      description: `Reversal: ${e.description}`,
    }));
    const rev = await this.post(b, branch, u, {
      sourceModule: 'ACCOUNTING',
      sourceDocumentType: 'REVERSAL',
      sourceDocumentId: id,
      postingDate: new Date().toISOString().slice(0, 10),
      description: d.reason,
      lines,
      idempotencyKey: `REV-${id}`,
    }, true);
    await this.db.query(
      `UPDATE financial_transactions SET status='REVERSED',reversal_transaction_id=$2 WHERE business_id=$1 AND id=$3`,
      [b, rev.id, id],
    );
    return rev;
  }
}
