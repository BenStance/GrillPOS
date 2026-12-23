import 'dotenv/config';
import pg from 'pg';

// One-time administrative cleanup. Never substitutes an expected balance for a
// physical count, and never reverses payments or posts a fictitious variance.
const BUSINESS_ID = '959c5833-badd-4f89-a994-04c5fb51bfe4';
const SHIFTS = new Map([
  ['d3350ed9-26c4-47a8-86be-7fc4f8976e7a', { number: 'SFT-000005', payments: 12 }],
  ['381b3827-bd4a-4caa-96f4-445138bd7ebe', { number: 'SFT-000006', payments: 0 }],
]);
const apply = process.argv.includes('--apply');
const client = new pg.Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 5432),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

try {
  await client.connect();
  await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
  await client.query("SET LOCAL lock_timeout = '5s'");

  const activeTabs = await client.query(
    `SELECT count(*)::int count FROM sales_tabs
     WHERE business_id=$1 AND status::text IN('OPEN','PARTIALLY_PAID','PAID')`,
    [BUSINESS_ID],
  );
  if (activeTabs.rows[0].count !== 0) throw new Error('Active tabs appeared; stop cleanup');

  const results = [];
  for (const [id, expected] of SHIFTS) {
    const shiftResult = await client.query(
      `SELECT * FROM cashier_shifts WHERE id=$1 AND business_id=$2 FOR UPDATE`,
      [id, BUSINESS_ID],
    );
    const shift = shiftResult.rows[0];
    if (!shift || shift.shift_number !== expected.number)
      throw new Error(`Unexpected shift identity: ${expected.number}`);
    if (shift.status === 'CLOSED') {
      if (!shift.closing_notes?.includes('ADMINISTRATIVE TEST CLEANUP - UNVERIFIED'))
        throw new Error(`${expected.number} was closed by another process`);
      results.push({ shift: expected.number, outcome: 'already administratively closed' });
      continue;
    }
    if (shift.status !== 'OPEN' || shift.counted_cash !== null || shift.cash_variance !== null)
      throw new Error(`${expected.number} is no longer an untouched open test shift`);

    const dependencies = await client.query(
      `SELECT
         (SELECT count(*)::int FROM order_payments WHERE cashier_shift_id=$1) payments,
         (SELECT count(*)::int FROM shift_payment_summaries WHERE cashier_shift_id=$1) summaries,
         (SELECT count(*)::int FROM reconciliation_shift_links WHERE cashier_shift_id=$1) reconciliations`,
      [id],
    );
    const dep = dependencies.rows[0];
    if (dep.payments !== expected.payments || dep.summaries !== 0 || dep.reconciliations !== 0)
      throw new Error(`${expected.number} dependencies changed; stop cleanup`);

    const [{ rows: cashRows }, { rows: movementRows }, { rows: expenseRows }] = await Promise.all([
      client.query(
        `SELECT coalesce(sum(op.amount) FILTER(WHERE pm.is_cash AND op.status='COMPLETED'),0)::numeric cash_sales,
                coalesce(sum(op.amount) FILTER(WHERE op.status='COMPLETED'),0)::numeric total_sales
         FROM order_payments op JOIN payment_methods pm ON pm.id=op.payment_method_id
         WHERE op.cashier_shift_id=$1`,
        [id],
      ),
      client.query(
        `SELECT coalesce(sum(amount) FILTER(WHERE movement_type='CASH_IN'),0)::numeric cash_in,
                coalesce(sum(amount) FILTER(WHERE movement_type='CASH_OUT'),0)::numeric cash_out,
                coalesce(sum(amount) FILTER(WHERE movement_type='CASH_DROP'),0)::numeric cash_drop
         FROM cash_movements WHERE cashier_shift_id=$1`,
        [id],
      ),
      client.query(
        `SELECT coalesce(sum(amount),0)::numeric total FROM expenses
         WHERE cashier_shift_id=$1 AND status='POSTED'`,
        [id],
      ),
    ]);
    const sales = cashRows[0];
    const movements = movementRows[0];
    const expenses = expenseRows[0];
    const expectedResult = await client.query(
      `SELECT round($1::numeric+$2::numeric+$3::numeric-$4::numeric-$5::numeric,2) expected`,
      [shift.opening_float, sales.cash_sales, movements.cash_in, movements.cash_out, movements.cash_drop],
    );
    const expectedCash = expectedResult.rows[0].expected;
    const methods = await client.query(
      `SELECT pm.id,pm.code,pm.name,
              coalesce(sum(op.amount) FILTER(WHERE op.status='COMPLETED'),0)::numeric expected_amount
       FROM payment_methods pm LEFT JOIN order_payments op
         ON op.payment_method_id=pm.id AND op.cashier_shift_id=$1
       WHERE pm.is_active AND (pm.business_id IS NULL OR pm.business_id=$2)
       GROUP BY pm.id ORDER BY pm.name`,
      [id, BUSINESS_ID],
    );

    results.push({ shift: expected.number, outcome: apply ? 'closed unverified' : 'would close unverified',
      expectedCash, totalSales: sales.total_sales, paymentCount: dep.payments });
    if (!apply) continue;

    for (const method of methods.rows) {
      await client.query(
        `INSERT INTO shift_payment_summaries(
           cashier_shift_id,payment_method_id,expected_amount,counted_amount,variance_amount
         ) VALUES($1,$2,$3,NULL,NULL)`,
        [id, method.id, method.code === 'CASH' ? expectedCash : method.expected_amount],
      );
    }
    const note = 'ADMINISTRATIVE TEST CLEANUP - UNVERIFIED: historical test shift closed without a physical cash or non-cash count. Expected amounts are system calculations only; no variance was measured or posted.';
    const updated = await client.query(
      `UPDATE cashier_shifts SET status='CLOSED',closed_at=now(),closed_by=NULL,
         expected_cash=$2,counted_cash=NULL,cash_variance=NULL,total_sales=$3,
         total_expenses=$4,total_cash_drops=$5,closing_notes=$6,
         closing_idempotency_key=$7,version=version+1,updated_at=now()
       WHERE id=$1 AND status='OPEN'`,
      [id, expectedCash, sales.total_sales, expenses.total, movements.cash_drop, note, `admin-unverified-${id}`],
    );
    if (updated.rowCount !== 1) throw new Error(`${expected.number} was not closed`);
    await client.query(
      `INSERT INTO audit_logs(
         business_id,branch_id,user_id,action,module,entity_type,entity_id,
         entity_reference,event_category,severity,reason,metadata
       ) VALUES($1,$2,NULL,'CASHIER_SHIFT_ADMIN_CLOSED_UNVERIFIED','SHIFTS',
         'CashierShift',$3,$4,'TRANSACTION','WARNING',$5,$6::jsonb)`,
      [BUSINESS_ID, shift.branch_id, id, shift.shift_number, note,
        JSON.stringify({ expectedCash, countedCash: null, cashVariance: null, paymentCount: dep.payments })],
    );
  }

  await client.query(apply ? 'COMMIT' : 'ROLLBACK');
  console.log(JSON.stringify({ mode: apply ? 'APPLIED' : 'DRY_RUN', results }, null, 2));
} catch (error) {
  try { await client.query('ROLLBACK'); } catch { /* connection may be unavailable */ }
  throw error;
} finally {
  await client.end();
}
