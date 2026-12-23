import type { EntityManager } from 'typeorm';
import { Branch } from '../../modules/branches/entities/branch.entity.js';
import { NumberSequence } from '../../modules/number-sequences/entities/number-sequence.entity.js';
import { NumberSequencesService } from '../../modules/number-sequences/number-sequences.service.js';

/** Posts the owner-contributed opening stock of a POS demo fixture, atomically. */
export async function ensureDemoOpeningInventory(
  manager: EntityManager,
  businessId: string,
  branchId: string,
  userId: string,
  amount: number,
  postingDate: string,
) {
  if (!Number.isSafeInteger(Math.round(amount * 100)) || amount <= 0)
    throw new Error('A positive opening inventory amount is required');
  const [existing] = await manager.query(
    `SELECT id,total_debit FROM financial_transactions
     WHERE business_id=$1 AND source_module='DEMO_OPENING_INVENTORY'
       AND source_document_id=$1`,
    [businessId],
  );
  if (existing) {
    if (Number(existing.total_debit) !== amount)
      throw new Error('Existing demo opening inventory journal has a different value');
    return existing;
  }
  const rows = await manager.query(
    `SELECT id,account_number FROM chart_of_accounts
     WHERE business_id=$1 AND account_number=ANY($2::text[])
       AND is_active=true AND is_heading=false AND deleted_at IS NULL`,
    [businessId, ['1200', '3100']],
  );
  const accounts = new Map<string, string>(rows.map((row: { account_number: string; id: string }) => [row.account_number, row.id]));
  if (!accounts.has('1200') || !accounts.has('3100'))
    throw new Error('Demo opening inventory needs active Inventory 1200 and Owner Capital 3100 accounts');

  let [period] = await manager.query(
    `SELECT id,status FROM accounting_periods
     WHERE business_id=$1 AND $2::date BETWEEN start_date AND end_date
     ORDER BY start_date DESC LIMIT 1`,
    [businessId, postingDate],
  );
  if (!period) {
    const year = postingDate.slice(0, 4);
    const start = `${year}-01-01`;
    const end = `${year}-12-31`;
    let [fiscal] = await manager.query(
      `SELECT id FROM fiscal_years WHERE business_id=$1 AND $2::date BETWEEN start_date AND end_date LIMIT 1`,
      [businessId, postingDate],
    );
    if (!fiscal) {
      [fiscal] = await manager.query(
        `INSERT INTO fiscal_years(business_id,name,start_date,end_date)
         VALUES($1,$2,$3,$4) ON CONFLICT(business_id,start_date,end_date)
         DO UPDATE SET name=EXCLUDED.name RETURNING id`,
        [businessId, `FY ${year}`, start, end],
      );
    }
    [period] = await manager.query(
      `INSERT INTO accounting_periods(business_id,fiscal_year_id,name,start_date,end_date,status)
       VALUES($1,$2,$3,$4,$5,'OPEN')
       ON CONFLICT(business_id,start_date,end_date) DO UPDATE SET name=EXCLUDED.name
       RETURNING id,status`,
      [businessId, fiscal.id, `FY ${year}`, start, end],
    );
  }
  if (period.status === 'CLOSED') throw new Error('Opening inventory posting period is closed');

  const numberService = new NumberSequencesService(
    manager.getRepository(NumberSequence), manager.getRepository(Branch),
  );
  const transactionNumber = await numberService.nextIfConfigured(
    manager, businessId, branchId, 'FINANCIAL_TRANSACTION',
  ) ?? `FT-DEMO-STOCK-${businessId.slice(0, 8)}`;
  const [journal] = await manager.query(
    `INSERT INTO financial_transactions(
       business_id,branch_id,transaction_number,source_module,source_document_type,
       source_document_id,source_document_number,document_date,posting_date,
       accounting_period_id,description,total_debit,total_credit,idempotency_key,posted_by
     ) VALUES($1,$2,$3,'DEMO_OPENING_INVENTORY','OPENING_BALANCE',$1,
       'DEMO-OPENING-STOCK',$4,$4,$5,'Demo opening stock contributed by owner',$6,$6,$7,$8)
     ON CONFLICT(business_id,idempotency_key) DO NOTHING RETURNING id`,
    [businessId, branchId, transactionNumber, postingDate,
      period.id, amount, `AUTO:DEMO_OPENING_INVENTORY:${businessId}`, userId],
  );
  if (!journal) throw new Error('Opening inventory journal already exists; verify its lines');
  await manager.query(
    `INSERT INTO general_ledger_entries(
       financial_transaction_id,business_id,branch_id,account_id,posting_date,
       document_date,document_number,description,debit_amount,credit_amount,
       source_module,source_document_type,source_document_id
     ) VALUES
       ($1,$2,$3,$4,$6,$6,'DEMO-OPENING-STOCK','Demo opening inventory',$7,0,
        'DEMO_OPENING_INVENTORY','OPENING_BALANCE',$2),
       ($1,$2,$3,$5,$6,$6,'DEMO-OPENING-STOCK','Demo owner-contributed stock',0,$7,
        'DEMO_OPENING_INVENTORY','OPENING_BALANCE',$2)`,
    [journal.id, businessId, branchId, accounts.get('1200'), accounts.get('3100'), postingDate, amount],
  );
  return journal;
}
