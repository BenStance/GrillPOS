import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import { ApprovalsService } from '../approvals/approvals.service.js';
import { AccountingService } from '../accounting/accounting.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
@Injectable()
export class AccountsPayableService {
  constructor(
    private db: DataSource,
    private audit: AuditService,
    private approvals: ApprovalsService,
    private accounting: AccountingService,
    private numbers: NumberSequencesService,
  ) {}
  invoices(b: string, branch: string | null) {
    return this.db.query(
      `SELECT i.*,s.name supplier_name FROM supplier_invoices i JOIN suppliers s ON s.id=i.supplier_id WHERE i.business_id=$1 AND($2::uuid IS NULL OR i.branch_id=$2) ORDER BY i.invoice_date DESC LIMIT 100`,
      [b, branch],
    );
  }
  invoice(b: string, id: string) {
    return this.db
      .query(
        `SELECT i.*,s.name supplier_name FROM supplier_invoices i JOIN suppliers s ON s.id=i.supplier_id WHERE i.business_id=$1 AND i.id=$2`,
        [b, id],
      )
      .then((r) => {
        if (!r[0]) throw new NotFoundException('Supplier invoice not found');
        return r[0];
      });
  }
  async postInvoice(b: string, branch: string, u: AuthUser, id: string) {
    const posted = await this.db.transaction(async (m) => {
      const [i] = await m.query(
        `SELECT * FROM supplier_invoices WHERE business_id=$1 AND branch_id=$2 AND id=$3 FOR UPDATE`,
        [b, branch, id],
      );
      if (!i) throw new NotFoundException('Supplier invoice not found');
      if (i.ap_posting_status === 'POSTED') return i;
      const [e] = await m.query(
        `INSERT INTO supplier_ledger_entries(business_id,branch_id,supplier_id,entry_type,document_type,document_id,document_number,posting_date,due_date,original_amount,remaining_amount,created_by) VALUES($1,$2,$3,'INVOICE',$4,$5,$6,now(),$7,$8,$8,$9) RETURNING *`,
        [
          b,
          branch,
          i.supplier_id,
          'SUPPLIER_INVOICE',
          id,
          i.document_number,
          i.due_date,
          i.original_amount,
          u.sub,
        ],
      );
      await m.query(
        `UPDATE supplier_invoices SET status='POSTED',ap_posting_status='POSTED',supplier_ledger_entry_id=$2,outstanding_amount=original_amount,updated_at=now() WHERE id=$1`,
        [id, e.id],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u.sub,
          action: 'SUPPLIER_INVOICE_POSTED',
          module: 'ACCOUNTS_PAYABLE',
          entityType: 'supplier_invoice',
          entityId: id,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return i;
    });
    await this.accounting.postSupplierInvoice(b, branch, u.sub, posted);
    return posted;
  }
  async creditCreate(b: string, branch: string, u: AuthUser, d: any) {
    if (
      !d.supplierId ||
      Number(d.totalAmount) <= 0 ||
      !d.reason
    )
      throw new BadRequestException(
        'Supplier, document, positive amount and reason are required',
      );
    const r = await this.db.transaction(async (m) => {
      const documentNumber = await this.numbers.nextIfConfigured(m, b, branch, 'SUPPLIER_CREDIT_NOTE') ?? d.documentNumber;
      if (!documentNumber) throw new BadRequestException('Document number is required when no number series is configured');
      return m.query(
      `INSERT INTO supplier_credit_notes(business_id,branch_id,supplier_id,supplier_invoice_id,document_number,supplier_credit_number,credit_date,reason,subtotal,tax_amount,total_amount,remaining_amount,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12) RETURNING *`,
      [
        b,
        branch,
        d.supplierId,
        d.supplierInvoiceId ?? null,
        documentNumber,
        d.supplierCreditNumber ?? null,
        d.creditDate ?? new Date(),
        d.reason,
        d.subtotal ?? d.totalAmount,
        d.taxAmount ?? 0,
        d.totalAmount,
        u.sub,
      ],
      );
    });
    return r[0];
  }
  credits(b: string, branch: string | null) {
    return this.db.query(
      `SELECT * FROM supplier_credit_notes WHERE business_id=$1 AND($2::uuid IS NULL OR branch_id=$2) ORDER BY credit_date DESC LIMIT 100`,
      [b, branch],
    );
  }
  credit(b: string, id: string) {
    return this.db
      .query(
        `SELECT * FROM supplier_credit_notes WHERE business_id=$1 AND id=$2`,
        [b, id],
      )
      .then((r) => {
        if (!r[0]) throw new NotFoundException('Credit note not found');
        return r[0];
      });
  }
  updateCredit(b: string, id: string, d: any) {
    return this.db
      .query(
        `UPDATE supplier_credit_notes SET reason=coalesce($3,reason),supplier_credit_number=coalesce($4,supplier_credit_number),updated_at=now() WHERE business_id=$1 AND id=$2 AND status='DRAFT' RETURNING *`,
        [b, id, d.reason ?? null, d.supplierCreditNumber ?? null],
      )
      .then((r) => {
        if (!r[0])
          throw new ConflictException('Only draft credit notes can be edited');
        return r[0];
      });
  }
  async postCredit(b: string, branch: string, u: AuthUser, id: string) {
    const posted = await this.db.transaction(async (m) => {
      const [c] = await m.query(
        `SELECT * FROM supplier_credit_notes WHERE business_id=$1 AND branch_id=$2 AND id=$3 FOR UPDATE`,
        [b, branch, id],
      );
      if (!c) throw new NotFoundException('Credit note not found');
      if (c.status === 'POSTED') return c;
      if (!['APPROVED', 'DRAFT'].includes(c.status))
        throw new ConflictException('Credit note is not ready');
      const [e] = await m.query(
        `INSERT INTO supplier_ledger_entries(business_id,branch_id,supplier_id,entry_type,document_type,document_id,document_number,posting_date,original_amount,remaining_amount,created_by) VALUES($1,$2,$3,'CREDIT_NOTE','SUPPLIER_CREDIT_NOTE',$4,$5,now(),$6,$6,$7) RETURNING *`,
        [
          b,
          branch,
          c.supplier_id,
          id,
          c.document_number,
          c.total_amount,
          u.sub,
        ],
      );
      await m.query(
        `UPDATE supplier_credit_notes SET status='POSTED',posted_by=$2,posted_at=now(),updated_at=now() WHERE id=$1`,
        [id, u.sub],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u.sub,
          action: 'SUPPLIER_CREDIT_NOTE_POSTED',
          module: 'ACCOUNTS_PAYABLE',
          entityType: 'supplier_credit_note',
          entityId: id,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return c;
    });
    await this.accounting.postOperational(b, branch, u.sub, {
      sourceModule: 'ACCOUNTS_PAYABLE', sourceDocumentType: 'SUPPLIER_CREDIT_NOTE', sourceDocumentId: id,
      sourceDocumentNumber: posted.document_number, postingDate: new Date().toISOString().slice(0, 10),
      description: `Supplier credit: ${posted.document_number}`, debitAccountNumber: '2100', creditAccountNumber: '5300', amount: Number(posted.total_amount),
    });
    return posted;
  }
  async paymentCreate(b: string, branch: string, u: AuthUser, d: any) {
    if (
      !d.supplierId ||
      Number(d.amount) <= 0 ||
      !d.paymentMethodId ||
      !d.paymentReference
    )
      throw new BadRequestException(
        'Supplier, amount, method and reference are required',
      );
    const r = await this.db.transaction(async (m) => {
      const documentNumber = await this.numbers.nextIfConfigured(m, b, branch, 'SUPPLIER_PAYMENT') ?? d.documentNumber;
      if (!documentNumber) throw new BadRequestException('Document number is required when no number series is configured');
      return m.query(
      `INSERT INTO supplier_payments(business_id,branch_id,supplier_id,document_number,payment_date,payment_method_id,amount,unallocated_amount,payment_reference,notes,idempotency_key,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$7,$8,$9,$10,$11) RETURNING *`,
      [
        b,
        branch,
        d.supplierId,
        documentNumber,
        d.paymentDate ?? new Date(),
        d.paymentMethodId,
        d.amount,
        d.paymentReference,
        d.notes ?? null,
        d.idempotencyKey ?? null,
        u.sub,
      ],
      );
    });
    return r[0];
  }
  payments(b: string, branch: string | null) {
    return this.db.query(
      `SELECT * FROM supplier_payments WHERE business_id=$1 AND($2::uuid IS NULL OR branch_id=$2) ORDER BY payment_date DESC LIMIT 100`,
      [b, branch],
    );
  }
  payment(b: string, id: string) {
    return this.db
      .query(`SELECT * FROM supplier_payments WHERE business_id=$1 AND id=$2`, [
        b,
        id,
      ])
      .then((r) => {
        if (!r[0]) throw new NotFoundException('Supplier payment not found');
        return r[0];
      });
  }
  updatePayment(b: string, id: string, d: any) {
    return this.db
      .query(
        `UPDATE supplier_payments SET notes=coalesce($3,notes),payment_reference=coalesce($4,payment_reference),updated_at=now() WHERE business_id=$1 AND id=$2 AND status='DRAFT' RETURNING *`,
        [b, id, d.notes ?? null, d.paymentReference ?? null],
      )
      .then((r) => {
        if (!r[0])
          throw new ConflictException('Only draft payments can be edited');
        return r[0];
      });
  }
  async postPayment(b: string, branch: string, u: AuthUser, id: string) {
    const posted = await this.db.transaction(async (m) => {
      const [p] = await m.query(
        `SELECT * FROM supplier_payments WHERE business_id=$1 AND branch_id=$2 AND id=$3 FOR UPDATE`,
        [b, branch, id],
      );
      if (!p) throw new NotFoundException('Supplier payment not found');
      if (p.status === 'POSTED') return p;
      if (p.status !== 'APPROVED' && p.status !== 'DRAFT')
        throw new ConflictException('Payment is not ready');
      const [e] = await m.query(
        `INSERT INTO supplier_ledger_entries(business_id,branch_id,supplier_id,entry_type,document_type,document_id,document_number,posting_date,original_amount,remaining_amount,created_by) VALUES($1,$2,$3,'PAYMENT','SUPPLIER_PAYMENT',$4,$5,now(),$6,$6,$7) RETURNING *`,
        [b, branch, p.supplier_id, id, p.document_number, p.amount, u.sub],
      );
      await m.query(
        `UPDATE supplier_payments SET status='POSTED',posted_by=$2,posted_at=now(),updated_at=now() WHERE id=$1`,
        [id, u.sub],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u.sub,
          action: 'SUPPLIER_PAYMENT_POSTED',
          module: 'ACCOUNTS_PAYABLE',
          entityType: 'supplier_payment',
          entityId: id,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return p;
    });
    const [method] = await this.db.query(`SELECT code,is_cash FROM payment_methods WHERE id=$1 AND (business_id=$2 OR business_id IS NULL)`, [posted.payment_method_id, b]);
    if (!method) throw new ConflictException('Payment method not found');
    const creditAccountNumber = method.is_cash ? '1100' : method.code === 'CARD' ? '1140' : method.code === 'BANK_TRANSFER' ? '1120' : '1130';
    await this.accounting.postOperational(b, branch, u.sub, {
      sourceModule: 'ACCOUNTS_PAYABLE', sourceDocumentType: 'SUPPLIER_PAYMENT', sourceDocumentId: id,
      sourceDocumentNumber: posted.document_number, postingDate: new Date().toISOString().slice(0, 10),
      description: `Supplier payment: ${posted.document_number}`, debitAccountNumber: '2100', creditAccountNumber, amount: Number(posted.amount),
    });
    return posted;
  }
  async allocate(b: string, u: AuthUser, paymentId: string, d: any) {
    if (Number(d.amount) <= 0)
      throw new BadRequestException('Positive allocation required');
    return this.db.transaction(async (m) => {
      const [p] = await m.query(
        `SELECT * FROM supplier_payments WHERE business_id=$1 AND id=$2 FOR UPDATE`,
        [b, paymentId],
      );
      const [src] = await m.query(
        `SELECT * FROM supplier_ledger_entries WHERE business_id=$1 AND document_id=$2 AND entry_type='PAYMENT' FOR UPDATE`,
        [b, paymentId],
      );
      const [target] = await m.query(
        `SELECT * FROM supplier_ledger_entries WHERE business_id=$1 AND id=$3 AND supplier_id=$2 AND entry_type='INVOICE' FOR UPDATE`,
        [b, p?.supplier_id, d.targetEntryId],
      );
      if (
        !p ||
        !src ||
        !target ||
        Number(d.amount) > Number(src.remaining_amount) ||
        Number(d.amount) > Number(target.remaining_amount)
      )
        throw new ConflictException('Allocation exceeds remaining balance');
      const [a] = await m.query(
        `INSERT INTO supplier_payment_allocations(business_id,supplier_id,source_entry_id,target_invoice_entry_id,allocation_type,amount,allocated_by) VALUES($1,$2,$3,$4,'PAYMENT',$5,$6) RETURNING *`,
        [b, p.supplier_id, src.id, target.id, d.amount, u.sub],
      );
      await m.query(
        `UPDATE supplier_ledger_entries SET allocated_amount=allocated_amount+$2,remaining_amount=remaining_amount-$2,status=CASE WHEN remaining_amount-$2<=0 THEN 'CLOSED'::supplier_ledger_status ELSE status END WHERE id IN($1,$3)`,
        [src.id, d.amount, target.id],
      );
      await m.query(
        `UPDATE supplier_payments SET allocated_amount=allocated_amount+$2,unallocated_amount=unallocated_amount-$2 WHERE id=$1`,
        [paymentId, d.amount],
      );
      return a;
    });
  }
  allocations(b: string, id: string) {
    return this.db.query(
      `SELECT a.* FROM supplier_payment_allocations a JOIN supplier_payments p ON p.id=$2 WHERE a.business_id=$1 AND a.source_entry_id IN(SELECT id FROM supplier_ledger_entries WHERE document_id=$2)`,
      [b, id],
    );
  }
  reverse(b: string, u: AuthUser, id: string, d: any) {
    return this.db
      .query(
        `UPDATE supplier_payment_allocations a SET reversed_at=now(),reversed_by=$2,reversal_reason=$3 WHERE a.business_id=$1 AND a.id=$4 AND a.reversed_at IS NULL RETURNING *`,
        [b, u.sub, d.reason ?? null, id],
      )
      .then((r) => {
        if (!r[0]) throw new ConflictException('Allocation cannot be reversed');
        return r[0];
      });
  }
  ledger(b: string, supplier: string | null) {
    return this.db.query(
      `SELECT * FROM supplier_ledger_entries WHERE business_id=$1 AND($2::uuid IS NULL OR supplier_id=$2) ORDER BY posting_date DESC LIMIT 200`,
      [b, supplier],
    );
  }
  outstanding(b: string, supplier: string | null) {
    return this.db.query(
      `SELECT supplier_id,sum(remaining_amount) outstanding_amount FROM supplier_ledger_entries WHERE business_id=$1 AND entry_type='INVOICE' AND status='OPEN' AND($2::uuid IS NULL OR supplier_id=$2) GROUP BY supplier_id`,
      [b, supplier],
    );
  }
  ageing(b: string, supplier: string | null) {
    return this.db.query(
      `SELECT supplier_id,CASE WHEN due_date>=current_date THEN 'CURRENT' WHEN current_date-due_date<=30 THEN '1_30' WHEN current_date-due_date<=60 THEN '31_60' WHEN current_date-due_date<=90 THEN '61_90' ELSE 'OVER_90' END bucket,sum(remaining_amount) amount FROM supplier_ledger_entries WHERE business_id=$1 AND entry_type='INVOICE' AND status='OPEN' AND($2::uuid IS NULL OR supplier_id=$2) GROUP BY supplier_id,bucket`,
      [b, supplier],
    );
  }
  statement(b: string, supplier: string, from?: string, to?: string) {
    return this.db.query(
      `SELECT * FROM supplier_ledger_entries WHERE business_id=$1 AND supplier_id=$2 AND($3::timestamptz IS NULL OR posting_date>=$3)AND($4::timestamptz IS NULL OR posting_date<=$4) ORDER BY posting_date`,
      [b, supplier, from ?? null, to ?? null],
    );
  }
  summary(b: string) {
    return this.db.query(
      `SELECT coalesce(sum(CASE WHEN entry_type='INVOICE' THEN remaining_amount ELSE 0 END),0) payable,coalesce(sum(CASE WHEN entry_type='PAYMENT' THEN remaining_amount ELSE 0 END),0) unapplied_payments FROM supplier_ledger_entries WHERE business_id=$1 AND status='OPEN'`,
      [b],
    );
  }
}
