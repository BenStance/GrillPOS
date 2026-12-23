import 'dotenv/config';
import dataSource from '../data-source.js';
import { ensureDemoOpeningInventory } from '../seeds/demo-opening-inventory.js';

const apply = process.argv.includes('--apply');
const businessCode = 'DEMO_LAKESIDE';

await dataSource.initialize();
try {
  const [business] = await dataSource.query(
    `SELECT id,code FROM businesses WHERE code=$1 AND deleted_at IS NULL`,
    [businessCode],
  );
  if (!business) throw new Error(`${businessCode} not found`);
  const [scope] = await dataSource.query(
    `SELECT br.id branch_id,u.id owner_id,
            to_char(min(p.created_at) AT TIME ZONE br.timezone,'YYYY-MM-DD') posting_date
     FROM branches br
     JOIN business_users bu ON bu.business_id=br.business_id AND bu.is_owner=true AND bu.is_active=true
     JOIN users u ON u.id=bu.user_id
     JOIN products p ON p.business_id=br.business_id AND p.description LIKE '%POS workflow fixture'
     WHERE br.business_id=$1 AND br.is_main_branch=true
     GROUP BY br.id,u.id,br.timezone LIMIT 1`,
    [business.id],
  );
  if (!scope) throw new Error('Demo main branch, owner or seeded products missing');
  const [values] = await dataSource.query(
    `SELECT count(*)::int item_count,coalesce(sum(ib.inventory_value),0)::numeric stock_value,
            coalesce((SELECT sum(e.debit_amount-e.credit_amount)
              FROM general_ledger_entries e JOIN chart_of_accounts a ON a.id=e.account_id
              WHERE e.business_id=$1 AND a.account_number='1200'),0)::numeric gl_value
     FROM inventory_balances ib JOIN products p ON p.id=ib.product_id
     WHERE ib.business_id=$1 AND ib.branch_id=$2
       AND p.description LIKE '%POS workflow fixture'`,
    [business.id, scope.branch_id],
  );
  if (values.item_count !== 8) throw new Error('Expected exactly eight POS demo stock items; manual review required');
  const nonSale = await dataSource.query(
    `SELECT DISTINCT entry_type::text,document_type FROM inventory_ledger_entries
     WHERE business_id=$1 AND (entry_type::text<>'SALE_CONSUMPTION' OR document_type<>'SALES_TAB')`,
    [business.id],
  );
  if (nonSale.length) throw new Error('Non-sale inventory movements exist; opening stock cannot be inferred safely');
  const [unposted] = await dataSource.query(
    `SELECT count(DISTINCT l.document_id)::int n FROM inventory_ledger_entries l
     WHERE l.business_id=$1 AND l.document_type='SALES_TAB'
       AND NOT EXISTS (SELECT 1 FROM financial_transactions t
         WHERE t.business_id=$1 AND t.source_module='SALES_COGS'
           AND t.source_document_id=l.document_id)`,
    [business.id],
  );
  if (unposted.n) throw new Error('Sales consumption without a COGS journal exists; repair that first');
  const amount = Math.round((Number(values.stock_value) - Number(values.gl_value)) * 100) / 100;
  const report = { business: businessCode, stockValue: values.stock_value, inventoryGlBefore: values.gl_value, openingJournalRequired: amount };
  console.log(`${apply ? 'APPLY' : 'DRY RUN'} ${JSON.stringify(report)}`);
  if (apply) {
    if (amount <= 0) throw new Error('No positive unposted opening stock; no journal created');
    await dataSource.transaction(async (manager) => {
      await ensureDemoOpeningInventory(
        manager, business.id, scope.branch_id, scope.owner_id, amount, scope.posting_date,
      );
    });
    const [after] = await dataSource.query(
      `SELECT coalesce(sum(e.debit_amount-e.credit_amount),0)::numeric gl_value
       FROM general_ledger_entries e JOIN chart_of_accounts a ON a.id=e.account_id
       WHERE e.business_id=$1 AND a.account_number='1200'`,
      [business.id],
    );
    if (Number(after.gl_value) !== Number(values.stock_value))
      throw new Error('Inventory GL does not equal current demo stock value after posting');
    console.log(`POSTED inventory GL ${after.gl_value}; debits and credits are equal.`);
  }
} finally {
  if (dataSource.isInitialized) await dataSource.destroy();
}
