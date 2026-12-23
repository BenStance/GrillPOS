import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../../app.module.js';
import { AccountingService } from '../../modules/accounting/accounting.service.js';

const businessId = process.argv.find((arg) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(arg));
const apply = process.argv.includes('--apply');
if (!businessId) throw new Error('Usage: npm run ledger:backfill-sales -- <business-uuid> [--apply]');

const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
try {
  const db = app.get(DataSource);
  const accounting = app.get(AccountingService);
  const payments = await db.query(
    `SELECT p.id,p.branch_id,p.amount,p.received_by,p.received_at,p.status,
            pm.code method_code,st.id tab_id,st.tab_number
     FROM order_payments p
     JOIN payment_methods pm ON pm.id=p.payment_method_id
     JOIN sales_tabs st ON st.id=p.sales_tab_id
     WHERE p.business_id=$1 AND p.status='COMPLETED'
       AND NOT EXISTS(SELECT 1 FROM financial_transactions f WHERE f.business_id=$1 AND f.source_module='SALES_PAYMENT' AND f.source_document_id=p.id)
       AND NOT EXISTS(SELECT 1 FROM financial_transactions f WHERE f.business_id=$1 AND f.source_module='SALES' AND f.source_document_id=st.id)
     ORDER BY p.received_at,p.id`,
    [businessId],
  );
  const costs = await db.query(
    `SELECT st.id,st.branch_id,st.tab_number,st.opened_by,
            coalesce(sum(abs(l.total_cost)),0)::numeric amount,
            min(l.posting_date)::date posting_date
     FROM inventory_ledger_entries l
     JOIN sales_tabs st ON st.id=l.document_id AND st.business_id=l.business_id
     WHERE l.business_id=$1 AND l.document_type='SALES_TAB'
       AND l.entry_type='SALE_CONSUMPTION' AND st.status IN('PAID','CLOSED')
       AND NOT EXISTS(SELECT 1 FROM financial_transactions f WHERE f.business_id=$1 AND f.source_module='SALES_COGS' AND f.source_document_id=st.id)
     GROUP BY st.id HAVING sum(abs(l.total_cost))>0 ORDER BY min(l.posting_date),st.id`,
    [businessId],
  );
  const totals = { payments: payments.length, salesAmount: payments.reduce((sum: number, p: any) => sum + Number(p.amount), 0), costDocuments: costs.length, costAmount: costs.reduce((sum: number, c: any) => sum + Number(c.amount), 0) };
  process.stdout.write(`${apply ? 'APPLY' : 'DRY RUN'} ${businessId} ${JSON.stringify(totals)}\n`);
  if (apply) {
    for (const p of payments) {
      const debitAccountNumber = p.method_code === 'CASH' ? '1100' : p.method_code === 'CARD' ? '1140' : p.method_code === 'BANK_TRANSFER' ? '1120' : '1130';
      await accounting.postOperational(businessId, p.branch_id, p.received_by, {
        sourceModule: 'SALES_PAYMENT', sourceDocumentType: 'ORDER_PAYMENT', sourceDocumentId: p.id,
        sourceDocumentNumber: p.tab_number, postingDate: new Date(p.received_at).toISOString().slice(0, 10),
        description: `POS ${p.method_code} payment: ${p.tab_number}`,
        debitAccountNumber, creditAccountNumber: '4200', amount: Number(p.amount),
      });
    }
    for (const c of costs) await accounting.postOperational(businessId, c.branch_id, c.opened_by, {
      sourceModule: 'SALES_COGS', sourceDocumentType: 'SALES_TAB', sourceDocumentId: c.id,
      sourceDocumentNumber: c.tab_number, postingDate: new Date(c.posting_date).toISOString().slice(0, 10),
      description: `Cost of sales: ${c.tab_number}`,
      debitAccountNumber: '5200', creditAccountNumber: '1200', amount: Number(c.amount),
    });
    const [balance] = await db.query(`SELECT count(*)::int transactions,coalesce(sum(total_debit),0)::numeric debit,coalesce(sum(total_credit),0)::numeric credit FROM financial_transactions WHERE business_id=$1`, [businessId]);
    process.stdout.write(`Ledger: ${JSON.stringify(balance)}\n`);
  }
} finally {
  await app.close();
}
