import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../dist/app.module.js';
import { PosService } from '../dist/modules/sales/pos.service.js';
import { ShiftsService } from '../dist/modules/shifts/shifts.service.js';
import { FulfilmentService } from '../dist/modules/fulfilment/fulfilment.service.js';
import { PurchasingService } from '../dist/modules/purchasing/purchasing.service.js';
import { SuppliersService } from '../dist/modules/suppliers/suppliers.service.js';
import { StockLocationsService } from '../dist/modules/stock-locations/stock-locations.service.js';
import { InventoryDocumentsService } from '../dist/modules/inventory/inventory-documents.service.js';
import { ExpensesService } from '../dist/modules/expenses/expenses.service.js';
import { AccountsPayableService } from '../dist/modules/accounts-payable/accounts-payable.service.js';
import { ControlledConsumptionService } from '../dist/modules/controlled-consumption/controlled-consumption.service.js';
import { InventoryVarianceService } from '../dist/modules/inventory-variance/inventory-variance.service.js';
import { ApprovalsService } from '../dist/modules/approvals/approvals.service.js';
import { PaymentReconciliationService } from '../dist/modules/payment-reconciliation/payment-reconciliation.service.js';
import { BeverageControlService } from '../dist/modules/beverage-control/beverage-control.service.js';
import { AccountingService } from '../dist/modules/accounting/accounting.service.js';
import { AuditService } from '../dist/modules/audit/audit.service.js';
import { SubscriptionsService } from '../dist/modules/subscriptions/subscriptions.service.js';

if (process.env.NODE_ENV !== 'development') throw new Error('Development only');

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error', 'warn'],
});
app.get(SubscriptionsService).onModuleDestroy();
const db = app.get(DataSource);
const pos = app.get(PosService);
const shifts = app.get(ShiftsService);
const fulfilment = app.get(FulfilmentService);
const purchasing = app.get(PurchasingService);
const suppliers = app.get(SuppliersService);
const locations = app.get(StockLocationsService);
const inventory = app.get(InventoryDocumentsService);
const expenses = app.get(ExpensesService);
const payable = app.get(AccountsPayableService);
const consumption = app.get(ControlledConsumptionService);
const variance = app.get(InventoryVarianceService);
const approvals = app.get(ApprovalsService);
const reconciliation = app.get(PaymentReconciliationService);
const beverage = app.get(BeverageControlService);
const accounting = app.get(AccountingService);
const audit = app.get(AuditService);

const [{ id: businessId }] = await db.query(
  `SELECT id FROM businesses WHERE code='DEMO_LAKESIDE' AND status='APPROVED'`,
);
if (process.env.POS_WORKFLOW_BUSINESS_ID !== businessId)
  throw new Error('Demo business configuration mismatch');
const [{ id: branchId }] = await db.query(
  `SELECT id FROM branches WHERE business_id=$1 AND is_main_branch AND status='ACTIVE'`,
  [businessId],
);
const staff = await db.query(
  `SELECT u.id,u.email,bu.id membership_id,r.code role
  FROM business_users bu JOIN users u ON u.id=bu.user_id
  JOIN user_roles ur ON ur.business_user_id=bu.id AND ur.is_active AND ur.revoked_at IS NULL
  JOIN roles r ON r.id=ur.role_id WHERE bu.business_id=$1 AND bu.is_active AND u.is_active`,
  [businessId],
);
const actor = (role) => {
  const row = staff.find((x) => x.role === role);
  if (!row) throw new Error(`Missing ${role} fixture`);
  return {
    sub: row.id,
    email: row.email,
    businessId,
    branchId,
    membershipId: row.membership_id,
    platformRole: 'STANDARD_USER',
    tokenType: 'access',
    isBusinessOwner: role === 'OWNER',
  };
};
const owner = actor('OWNER'),
  cashier = actor('CASHIER'),
  manager = actor('MANAGER');
const storekeeper = actor('STOREKEEPER'),
  accountant = actor('ACCOUNTANT');
const bartender = actor('BARTENDER'),
  kitchen = actor('KITCHEN_STAFF');
const products = await db.query(
  `SELECT p.id,p.sku,p.name,p.base_unit_id unit_id,p.standard_cost::float cost,
  mi.id menu_item_id,pb.preferred_stock_location_id location_id,sl.code location_code
  FROM products p JOIN menu_items mi ON mi.product_id=p.id AND mi.is_active
  JOIN product_branches pb ON pb.product_id=p.id AND pb.branch_id=$2
  JOIN stock_locations sl ON sl.id=pb.preferred_stock_location_id
  WHERE p.business_id=$1 AND p.is_active ORDER BY p.sku`,
  [businessId, branchId],
);
if (products.length !== 8)
  throw new Error('Expected eight POS workflow products');
const tables = await db.query(
  `SELECT id FROM service_tables WHERE business_id=$1 AND branch_id=$2 AND operational_status='ACTIVE' ORDER BY code`,
  [businessId, branchId],
);
const methods = await db.query(
  `SELECT DISTINCT ON(code) id,code FROM payment_methods WHERE (business_id=$1 OR business_id IS NULL) AND is_active ORDER BY code,business_id NULLS LAST`,
  [businessId],
);
const method = (code) => methods.find((x) => x.code === code).id;
const categories = await db.query(
  `SELECT id,code,name FROM expense_categories WHERE business_id=$1 AND is_active ORDER BY code`,
  [businessId],
);
const reasons = await db.query(
  `SELECT id,code FROM controlled_consumption_reasons WHERE business_id=$1`,
  [businessId],
);
const existingLocations = await db.query(
  `SELECT id,code FROM stock_locations WHERE business_id=$1 AND branch_id=$2`,
  [businessId, branchId],
);
let mainStore = existingLocations.find((x) => x.code === 'MAIN');
const barLocation = existingLocations.find((x) => x.code === 'BAR').id;

// All service transactions during a simulated day use one private connection.
// A failed service call rolls back that entire day, including number sequences.
async function inDay(fn) {
  const runner = db.createQueryRunner();
  await runner.connect();
  await runner.startTransaction('SERIALIZABLE');
  const originalManager = db.manager;
  const originalQuery = db.query;
  const originalRecord = audit.record;
  db.manager = runner.manager;
  db.query = async (sql, params, queryRunner) => {
    const result = await originalQuery.call(
      db,
      sql,
      params,
      queryRunner ?? runner,
    );
    // Services consume RETURNING rows, while TypeORM's PostgreSQL raw driver
    // returns [rows, affected] for UPDATE and DELETE statements.
    if (
      /^\s*(UPDATE|DELETE)\b/i.test(sql) &&
      /\bRETURNING\b/i.test(sql) &&
      Array.isArray(result?.[0])
    )
      return result[0];
    return result;
  };
  audit.record = (input, entityManager) =>
    originalRecord.call(audit, input, entityManager ?? runner.manager);
  try {
    const [{ cutoff }] = await db.query('SELECT now()::text cutoff');
    const result = await fn(cutoff);
    await runner.commitTransaction();
    return result;
  } catch (error) {
    await runner.rollbackTransaction();
    throw error;
  } finally {
    db.manager = originalManager;
    db.query = originalQuery;
    audit.record = originalRecord;
    await runner.release();
  }
}

// Every table in this list is a tenant-owned operational document or its child.
// The immutable ledgers are temporarily unlocked only within the backdating
// transaction, after the services have posted them. No amounts are modified.
const immutable = {
  audit_logs: 'trg_audit_append_only',
  financial_transactions: 'trg_financial_immutable',
  general_ledger_entries: 'trg_gl_immutable',
  supplier_ledger_entries: 'trg_supplier_ledger_append_only',
  approval_actions: 'trg_approval_actions_append_only',
};
const children = {
  order_ticket_lines: ['order_tickets', 'order_ticket_id'],
  shift_payment_summaries: ['cashier_shifts', 'cashier_shift_id'],
  purchase_order_lines: ['purchase_orders', 'purchase_order_id'],
  goods_receipt_lines: ['goods_receipts', 'goods_receipt_id'],
  supplier_invoice_lines: ['supplier_invoices', 'supplier_invoice_id'],
  controlled_consumption_lines: [
    'controlled_consumptions',
    'controlled_consumption_id',
  ],
  inventory_variance_lines: [
    'inventory_variance_sessions',
    'variance_session_id',
  ],
  stock_count_lines: ['stock_counts', 'stock_count_id'],
  approval_actions: ['approval_requests', 'approval_request_id'],
  reconciliation_matches: [
    'payment_reconciliation_sessions',
    'reconciliation_session_id',
  ],
  reconciliation_statement_lines: [
    'payment_reconciliation_sessions',
    'reconciliation_session_id',
  ],
};
const operational = [
  'cashier_shifts',
  'shift_payment_summaries',
  'cash_movements',
  'sales_tabs',
  'sales_orders',
  'sales_order_lines',
  'order_tickets',
  'order_ticket_lines',
  'sales_discounts',
  'sales_inventory_reservations',
  'order_payments',
  'receipts',
  'purchase_orders',
  'purchase_order_lines',
  'goods_receipts',
  'goods_receipt_lines',
  'supplier_invoices',
  'supplier_invoice_lines',
  'supplier_ledger_entries',
  'supplier_payments',
  'supplier_payment_allocations',
  'stock_transfers',
  'stock_requisitions',
  'stock_counts',
  'stock_count_lines',
  'stock_adjustments',
  'controlled_consumptions',
  'controlled_consumption_lines',
  'inventory_variance_sessions',
  'inventory_variance_lines',
  'expenses',
  'inventory_ledger_entries',
  'financial_transactions',
  'general_ledger_entries',
  'audit_logs',
  'notification_outbox',
  'notifications',
  'approval_requests',
  'approval_actions',
  'payment_reconciliation_sessions',
  'reconciliation_matches',
  'reconciliation_statement_lines',
  'open_beverage_containers',
  'beverage_container_measurements',
  'beverage_consumption_entries',
];
const timeColumns = await db.query(
  `SELECT table_name,column_name,data_type FROM information_schema.columns
  WHERE table_schema='public' AND table_name=ANY($1::text[]) AND (data_type LIKE 'timestamp%' OR data_type='date')`,
  [operational],
);
const today = (
  await db.query(
    `SELECT to_char(now() AT TIME ZONE 'Africa/Dar_es_Salaam','YYYY-MM-DD') AS "day"`,
  )
)[0].day;
const at = (day, hour, minute = 0) =>
  `${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+03:00`;

async function backdate(cutoff, day, orderTimes, shiftId) {
  for (const [table, trigger] of Object.entries(immutable))
    await db.query(`ALTER TABLE ${table} DISABLE TRIGGER ${trigger}`);
  for (const table of operational) {
    const cols = timeColumns.filter((x) => x.table_name === table);
    if (!cols.length) continue;
    const parent = children[table];
    const scope = parent
      ? `EXISTS(SELECT 1 FROM ${parent[0]} p WHERE p.id=t.${parent[1]} AND p.business_id=$1)`
      : 't.business_id=$1';
    const anchor = ['created_at', 'counted_at', 'action_at'].find((name) =>
      cols.some((c) => c.column_name === name),
    );
    if (!anchor) continue;
    const base = at(
      day,
      /purchase|supplier|goods_receipt|stock_|inventory_variance/.test(table)
        ? 10
        : 17,
    );
    const updates = cols
      .filter(
        (c) =>
          ![
            'expiry_date',
            'due_date',
            'expected_date',
            'required_date',
            'next_attempt_at',
            'period_from',
            'period_to',
            'transaction_date',
          ].includes(c.column_name) ||
          (c.column_name === 'transaction_date' &&
            table === 'controlled_consumptions'),
      )
      .map(({ column_name: name, data_type: type }) => {
        if (type === 'date')
          return `${name}=CASE WHEN t.${name}=$4::date THEN $5::date ELSE t.${name} END`;
        const fixed =
          name === 'opened_at' && table === 'cashier_shifts'
            ? at(day, 12)
            : name === 'closed_at' && table === 'cashier_shifts'
              ? at(day, 22)
              : null;
        return `${name}=CASE WHEN t.${name}>=$2::timestamptz THEN ${fixed ? `'${fixed}'::timestamptz` : '$3::timestamptz+(t.' + name + '-$2::timestamptz)'} ELSE t.${name} END`;
      });
    if (updates.length)
      await db.query(
        `UPDATE ${table} t SET ${updates.join(',')} WHERE ${scope} AND t.${anchor}>=$2::timestamptz`,
        [businessId, cutoff, base, today, day].slice(
          0,
          updates.some((x) => x.includes('$5')) ? 5 : 3,
        ),
      );
  }
  // Separate order timestamps throughout the shift, with realistic stage spacing.
  for (const { tabId, time } of orderTimes) {
    await db.query(
      `UPDATE sales_tabs SET created_at=$2,opened_at=$2,updated_at=$2::timestamptz+interval '25 minutes',closed_at=CASE WHEN closed_at IS NULL THEN NULL ELSE $2::timestamptz+interval '25 minutes' END WHERE id=$1 AND business_id=$3`,
      [tabId, time, businessId],
    );
    await db.query(
      `UPDATE sales_orders SET created_at=$2,confirmed_at=CASE WHEN confirmed_at IS NULL THEN NULL ELSE $2::timestamptz+interval '2 minutes' END,updated_at=$2::timestamptz+interval '20 minutes' WHERE sales_tab_id=$1 AND business_id=$3`,
      [tabId, time, businessId],
    );
    await db.query(
      `UPDATE sales_order_lines l SET created_at=$2,updated_at=$2::timestamptz+interval '20 minutes' FROM sales_orders o WHERE l.sales_order_id=o.id AND o.sales_tab_id=$1 AND l.business_id=$3`,
      [tabId, time, businessId],
    );
    await db.query(
      `UPDATE order_tickets SET created_at=$2::timestamptz+interval '2 minutes',sent_at=$2::timestamptz+interval '2 minutes',accepted_at=CASE WHEN accepted_at IS NULL THEN NULL ELSE $2::timestamptz+interval '4 minutes' END,started_at=CASE WHEN started_at IS NULL THEN NULL ELSE $2::timestamptz+interval '5 minutes' END,ready_at=CASE WHEN ready_at IS NULL THEN NULL ELSE $2::timestamptz+interval '15 minutes' END,completed_at=CASE WHEN completed_at IS NULL THEN NULL ELSE $2::timestamptz+interval '20 minutes' END,updated_at=$2::timestamptz+interval '20 minutes' WHERE sales_tab_id=$1 AND business_id=$3`,
      [tabId, time, businessId],
    );
    await db.query(
      `UPDATE order_ticket_lines l SET created_at=t.created_at,updated_at=t.updated_at,started_at=CASE WHEN l.started_at IS NULL THEN NULL ELSE t.started_at END,ready_at=CASE WHEN l.ready_at IS NULL THEN NULL ELSE t.ready_at END,completed_at=CASE WHEN l.completed_at IS NULL THEN NULL ELSE t.completed_at END FROM order_tickets t WHERE l.order_ticket_id=t.id AND t.sales_tab_id=$1 AND t.business_id=$2`,
      [tabId, businessId],
    );
    await db.query(
      `UPDATE order_payments SET created_at=$2::timestamptz+interval '23 minutes',received_at=$2::timestamptz+interval '23 minutes' WHERE sales_tab_id=$1 AND business_id=$3`,
      [tabId, time, businessId],
    );
    await db.query(
      `UPDATE receipts SET created_at=$2::timestamptz+interval '25 minutes',issued_at=$2::timestamptz+interval '25 minutes' WHERE sales_tab_id=$1 AND business_id=$3`,
      [tabId, time, businessId],
    );
    await db.query(
      `UPDATE sales_inventory_reservations SET created_at=$2::timestamptz+interval '2 minutes',consumed_at=CASE WHEN consumed_at IS NULL THEN NULL ELSE $2::timestamptz+interval '25 minutes' END,released_at=CASE WHEN released_at IS NULL THEN NULL ELSE $2::timestamptz+interval '25 minutes' END WHERE sales_tab_id=$1 AND business_id=$3`,
      [tabId, time, businessId],
    );
    await db.query(
      `UPDATE sales_discounts SET created_at=$2::timestamptz+interval '21 minutes' WHERE sales_tab_id=$1 AND business_id=$3`,
      [tabId, time, businessId],
    );
  }
  if (shiftId)
    await db.query(
      `UPDATE cashier_shifts SET created_at=$2,opened_at=$2,closed_at=$3,updated_at=$3 WHERE id=$1 AND business_id=$4`,
      [shiftId, at(day, 12), at(day, 22), businessId],
    );
  for (const [table, trigger] of Object.entries(immutable))
    await db.query(`ALTER TABLE ${table} ENABLE TRIGGER ${trigger}`);
}

let randomState = 20261223;
function random() {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
  return randomState / 2 ** 32;
}
const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
const pick = (list) => list[integer(0, list.length - 1)];
const dateOffset = (day, count) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + count);
  return d.toISOString().slice(0, 10);
};
const start = new Date(`${today}T12:00:00Z`);
start.setUTCMonth(start.getUTCMonth() - 6);
const startDay = start.toISOString().slice(0, 10);
const days = [];
for (let day = startDay; day < today; day = dateOffset(day, 1)) {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  if (
    [1, 3, 5, 6].includes(weekday) ||
    day === startDay ||
    day === dateOffset(today, -1)
  )
    days.push(day);
}

const supplierGroups = [
  {
    code: 'LAKE-BEVERAGES',
    name: 'Lake Zone Beverage Distributors',
    products: products.filter((p) => p.location_code === 'BAR'),
  },
  {
    code: 'MWANZA-FOODS',
    name: 'Mwanza Fresh Food Supplies',
    products: products.filter((p) => p.location_code !== 'BAR'),
  },
];

async function prepare() {
  if (!mainStore)
    mainStore = await locations.create(owner.sub, businessId, branchId, {
      code: 'MAIN',
      name: 'Main Store',
      locationType: 'MAIN_STORE',
      allowReceiving: true,
      allowSales: false,
      isDefault: true,
    });
  for (const group of supplierGroups) {
    let [supplier] = await db.query(
      `SELECT id FROM suppliers WHERE business_id=$1 AND code=$2`,
      [businessId, group.code],
    );
    if (!supplier)
      supplier = await suppliers.create(businessId, manager.sub, {
        code: group.code,
        name: group.name,
        city: 'Mwanza',
        region: 'Mwanza',
        paymentTermsDays: 14,
        creditLimit: 5000000,
      });
    group.id = supplier.id;
    for (const p of group.products) {
      const [link] = await db.query(
        `SELECT id FROM supplier_products WHERE supplier_id=$1 AND product_id=$2 AND purchase_unit_id=$3`,
        [supplier.id, p.id, p.unit_id],
      );
      if (!link)
        await suppliers.addProduct(businessId, supplier.id, {
          productId: p.id,
          purchaseUnitId: p.unit_id,
          latestUnitCost: p.cost,
          minimumOrderQuantity: 1,
          leadTimeDays: 2,
          isPreferred: true,
        });
    }
  }
  // The original POS fixture has a matching capital journal but no opening
  // stock ledger. Record its existing quantities without increasing balances.
  await inDay(async () => {
    const opening = dateOffset(startDay, -1);
    const [journal] = await db.query(
      `SELECT id,posting_date FROM financial_transactions WHERE business_id=$1 AND source_module='DEMO_OPENING_INVENTORY'`,
      [businessId],
    );
    const [{ count }] = await db.query(
      `SELECT count(*)::int count FROM inventory_ledger_entries WHERE business_id=$1 AND document_type='DEMO_OPENING_INVENTORY'`,
      [businessId],
    );
    if (!count) {
      const [{ operations }] = await db.query(
        `SELECT count(*)::int operations FROM sales_orders WHERE business_id=$1`,
        [businessId],
      );
      if (operations)
        throw new Error('Opening inventory requires the untouched POS fixture');
      await db.query(
        `INSERT INTO inventory_ledger_entries(business_id,branch_id,stock_location_id,product_id,entry_type,document_type,document_id,document_line_id,document_number,posting_date,quantity,unit_cost,total_cost,created_by,created_at)
        SELECT business_id,branch_id,stock_location_id,product_id,'POSITIVE_ADJUSTMENT','DEMO_OPENING_INVENTORY',$2,id,'DEMO-OPENING-STOCK',$3::date,quantity_on_hand,average_unit_cost,inventory_value,$4,$3::date
        FROM inventory_balances WHERE business_id=$1 AND quantity_on_hand>0`,
        [businessId, journal.id, opening, owner.sub],
      );
      await db.query(
        'ALTER TABLE financial_transactions DISABLE TRIGGER trg_financial_immutable',
      );
      await db.query(
        'ALTER TABLE general_ledger_entries DISABLE TRIGGER trg_gl_immutable',
      );
      await db.query(
        `UPDATE financial_transactions SET posting_date=$2::date,document_date=$2::date,created_at=$2::date,posted_at=$2::date WHERE id=$1`,
        [journal.id, opening],
      );
      await db.query(
        `UPDATE general_ledger_entries SET posting_date=$2::date,document_date=$2::date,created_at=$2::date WHERE financial_transaction_id=$1`,
        [journal.id, opening],
      );
      await db.query(
        'ALTER TABLE general_ledger_entries ENABLE TRIGGER trg_gl_immutable',
      );
      await db.query(
        'ALTER TABLE financial_transactions ENABLE TRIGGER trg_financial_immutable',
      );
    }
  });
}

async function restock(day) {
  const balances = await db.query(
    `SELECT product_id,stock_location_id,quantity_on_hand::float quantity FROM inventory_balances WHERE business_id=$1`,
    [businessId],
  );
  const quantity = (p, location) =>
    balances.find(
      (x) => x.product_id === p.id && x.stock_location_id === location,
    )?.quantity ?? 0;
  for (const group of supplierGroups) {
    const lines = group.products
      .filter(
        (p) => quantity(p, p.location_id) + quantity(p, mainStore.id) < 45,
      )
      .map((p) => ({
        productId: p.id,
        unitId: p.unit_id,
        quantity: integer(70, 115),
        unitCost: p.cost,
        taxRate: 0,
      }));
    if (!lines.length) continue;
    const ref = `${day}-${group.code}`;
    const po = await purchasing.createPo(businessId, manager.sub, {
      branchId,
      supplierId: group.id,
      documentNumber: `PO-${ref}`,
      orderDate: day,
      expectedDate: day,
      currencyCode: 'TZS',
      lines,
    });
    await purchasing.openPo(businessId, po.id);
    const receipt = await purchasing.createReceipt(
      businessId,
      storekeeper.sub,
      {
        branchId,
        supplierId: group.id,
        purchaseOrderId: po.id,
        stockLocationId: mainStore.id,
        documentNumber: `GR-${ref}`,
        receiptDate: day,
        supplierDeliveryNumber: `DL-${ref}`,
        lines: lines.map((l) => ({
          ...l,
          purchaseOrderLineId: po.lines.find(
            (x) => x.product_id === l.productId,
          ).id,
        })),
      },
    );
    await purchasing.postReceipt(businessId, storekeeper.sub, receipt.id);
    const invoice = await purchasing.createInvoice(businessId, accountant.sub, {
      branchId,
      supplierId: group.id,
      purchaseOrderId: po.id,
      goodsReceiptId: receipt.id,
      documentNumber: `INV-${ref}`,
      invoiceDate: day,
      dueDate: dateOffset(day, 14),
      lines: lines.map((l) => ({
        ...l,
        goodsReceiptLineId: receipt.lines.find(
          (x) => x.product_id === l.productId,
        ).id,
      })),
    });
    await purchasing.postInvoice(businessId, accountant.sub, invoice.id);
  }
  const current = await db.query(
    `SELECT product_id,stock_location_id,quantity_on_hand::float quantity FROM inventory_balances WHERE business_id=$1`,
    [businessId],
  );
  for (const locationId of new Set(products.map((p) => p.location_id))) {
    const lines = products
      .filter((p) => p.location_id === locationId)
      .map((p) => ({
        productId: p.id,
        unitId: p.unit_id,
        quantity: Math.min(
          current.find(
            (x) =>
              x.product_id === p.id && x.stock_location_id === mainStore.id,
          )?.quantity ?? 0,
          Math.max(
            0,
            65 -
              (current.find(
                (x) =>
                  x.product_id === p.id && x.stock_location_id === locationId,
              )?.quantity ?? 0),
          ),
        ),
      }))
      .filter((l) => l.quantity > 0);
    if (!lines.length) continue;
    const request = await inventory.createRequisition(businessId, storekeeper, {
      requestingLocationId: locationId,
      supplyingLocationId: mainStore.id,
      reason: 'Scheduled station replenishment',
      requiredDate: day,
      lines,
    });
    await inventory.submitRequisition(businessId, storekeeper, request.id);
    const transfer = await inventory.fulfilRequisition(
      businessId,
      storekeeper,
      request.id,
    );
    await inventory.dispatch(businessId, storekeeper, transfer.id);
    await inventory.receive(businessId, storekeeper, transfer.id);
  }
}

async function paySuppliers(day) {
  const invoices = await db.query(
    `SELECT * FROM supplier_invoices WHERE business_id=$1 AND ap_posting_status='POSTED' AND outstanding_amount>0 AND due_date<=$2::date ORDER BY due_date LIMIT 3`,
    [businessId, day],
  );
  for (const i of invoices) {
    if (random() < 0.15) continue;
    const amount = Number(i.outstanding_amount);
    const p = await payable.paymentCreate(businessId, branchId, accountant, {
      supplierId: i.supplier_id,
      documentNumber: `PAY-${i.document_number}`,
      paymentDate: day,
      paymentMethodId: method('BANK_TRANSFER'),
      amount,
      paymentReference: `BANK-${i.document_number}`,
      idempotencyKey: `history-${i.id}`,
    });
    await payable.postPayment(businessId, branchId, accountant, p.id);
    // The legacy append-only trigger also blocks the allocation service's
    // balance-only update. Permit that update inside this demo transaction.
    await db.query(
      'ALTER TABLE supplier_ledger_entries DISABLE TRIGGER trg_supplier_ledger_append_only',
    );
    await payable.allocate(businessId, accountant, p.id, {
      targetEntryId: i.supplier_ledger_entry_id,
      amount,
    });
    await db.query(
      'ALTER TABLE supplier_ledger_entries ENABLE TRIGGER trg_supplier_ledger_append_only',
    );
    await db.query(
      `UPDATE supplier_invoices SET paid_amount=paid_amount+$2::numeric,outstanding_amount=outstanding_amount-$2::numeric,payment_status=CASE WHEN outstanding_amount-$2::numeric=0 THEN 'PAID'::ap_payment_status ELSE 'PARTIALLY_PAID'::ap_payment_status END,last_payment_date=$3::date,updated_at=now() WHERE id=$1 AND business_id=$4`,
      [i.id, amount, day, businessId],
    );
  }
}

async function sell(day, index, shift, staffMember) {
  const orderType = pick([
    'DINE_IN',
    'DINE_IN',
    'DINE_IN',
    'BAR_COUNTER',
    'TAKEAWAY',
    'DELIVERY',
  ]);
  const order = await pos.createOrder(staffMember, {
    branchId,
    stockLocationId: barLocation,
    shiftId: shift.id,
    orderType,
    ...(orderType === 'DINE_IN' ? { tableId: pick(tables).id } : {}),
    notes: `Demo history ${day} #${index + 1}`,
  });
  const [{ sales_tab_id: tabId }] = await db.query(
    'SELECT sales_tab_id FROM sales_orders WHERE id=$1 AND business_id=$2',
    [order.id, businessId],
  );
  const selected = [...products]
    .sort(() => random() - 0.5)
    .slice(0, integer(1, 4));
  await pos.addLines(
    staffMember,
    order.id,
    selected.map((p) => ({
      menuItemId: p.menu_item_id,
      quantity: integer(1, 3),
    })),
  );
  const tickets = await pos.send(staffMember, order.id);
  if (random() < 0.045) {
    await pos.voidOrder(manager, order.id, 'Customer cancelled before payment');
    return tabId;
  }
  for (const t of tickets) {
    const [{ code }] = await db.query(
      `SELECT code FROM preparation_stations WHERE id=$1`,
      [t.preparation_station_id],
    );
    const preparer = code === 'BAR' ? bartender : kitchen;
    for (const status of ['ACCEPTED', 'PREPARING', 'READY', 'COMPLETED'])
      await fulfilment.transition(businessId, t.id, preparer.sub, status);
  }
  if (random() < 0.12)
    await pos.discount(manager, order.id, {
      discountType: 'PERCENTAGE',
      discountValue: pick([5, 10]),
      reason: pick(['Regular customer', 'Lunch promotion', 'Happy hour']),
    });
  const [{ total }] = await db.query(
    `SELECT total_amount::float total FROM sales_tabs WHERE id=$1`,
    [tabId],
  );
  const paymentMethod = pick([
    'CASH',
    'CASH',
    'CASH',
    'M_PESA',
    'MIXX_BY_YAS',
    'AIRTEL_MONEY',
    'CARD',
    'BANK_TRANSFER',
  ]);
  const payments = [
    {
      method: paymentMethod,
      amount: total,
      ...(paymentMethod === 'CASH'
        ? {}
        : { reference: `${paymentMethod}-${day}-${index + 1}` }),
    },
  ];
  if (paymentMethod !== 'CASH' && random() < 0.18) {
    const cashAmount = Math.floor(total / 2);
    payments[0].amount = total - cashAmount;
    payments.push({ method: 'CASH', amount: cashAmount });
  }
  const cash = payments.find((p) => p.method === 'CASH')?.amount;
  await pos.pay(
    staffMember,
    order.id,
    {
      shiftId: shift.id,
      payments,
      ...(cash ? { amountTendered: Math.ceil(cash / 1000) * 1000 } : {}),
    },
    `history-${day}-${index}`,
  );
  await pos.closeOrder(staffMember, order.id);
  return tabId;
}

async function stockCount(day) {
  const location = pick(existingLocations);
  const count = await inventory.createCount(businessId, storekeeper, {
    stockLocationId: location.id,
    countDate: day,
    notes: 'Routine stocktake',
  });
  const lines = await db.query(
    `SELECT id,product_id,expected_quantity::float quantity FROM stock_count_lines WHERE stock_count_id=$1`,
    [count.id],
  );
  const counted = lines.map((l) => ({
    lineId: l.id,
    countedQuantity:
      l.quantity > 2 && random() < 0.25 ? l.quantity - 1 : l.quantity,
  }));
  await inventory.saveCount(businessId, storekeeper, count.id, {
    lines: counted,
  });
  await inventory.postCount(businessId, manager, count.id);
  const changed = counted.filter(
    (l, i) => l.countedQuantity !== lines[i].quantity,
  );
  if (changed.length)
    await variance.create(businessId, branchId, manager, {
      sessionNumber: `VAR-${day}`,
      sourceType: 'STOCK_COUNT',
      sourceId: count.id,
      stockLocationId: location.id,
      varianceDate: day,
      notes: 'Stocktake shortage review',
      lines: changed.map((l) => {
        const source = lines.find((x) => x.id === l.lineId);
        const p = products.find((x) => x.id === source.product_id);
        return {
          productId: p.id,
          expectedQuantity: source.quantity,
          actualQuantity: l.countedQuantity,
          unitCost: p.cost,
        };
      }),
    });
}

async function seedDay(day, dayIndex) {
  const prior = await db.query(
    `SELECT id,status FROM cashier_shifts WHERE business_id=$1 AND opening_idempotency_key=$2`,
    [businessId, `history-${day}`],
  );
  if (prior.length) {
    if (prior[0].status !== 'CLOSED')
      throw new Error(`Unfinished history shift ${day}`);
    return false;
  }
  randomState = Number(day.replaceAll('-', ''));
  return inDay(async (cutoff) => {
    await restock(day);
    if (dayIndex % 3 === 0) await paySuppliers(day);
    const staffMember = dayIndex % 9 === 0 ? owner : cashier;
    const shift = await shifts.open(
      businessId,
      branchId,
      staffMember.sub,
      integer(6, 12) * 10000,
      `history-${day}`,
    );
    const count =
      integer(6, 12) + (new Date(`${day}T12:00:00Z`).getUTCDay() === 6 ? 4 : 0);
    const orderTimes = [];
    for (let i = 0; i < count; i++) {
      const tabId = await sell(day, i, shift, staffMember);
      const minute = Math.floor(60 + (i / (count - 1)) * 500) + integer(0, 8);
      orderTimes.push({
        tabId,
        time: at(day, 12 + Math.floor(minute / 60), minute % 60),
      });
    }
    const category = pick(categories);
    const e = await expenses.create(businessId, branchId, staffMember.sub, {
      expenseCategoryId: category.id,
      cashierShiftId: shift.id,
      paymentMethodId: method('CASH'),
      expenseDate: day,
      description: `${category.name} - daily operations`,
      amount: integer(4, 28) * 1000,
    });
    await expenses.post(businessId, e.id, manager.sub);
    if (dayIndex % 4 === 0) {
      const p = pick(products);
      const reason = pick(reasons);
      const loss = await consumption.create(businessId, branchId, storekeeper, {
        stockLocationId: p.location_id,
        reasonId: reason.id,
        notes: 'Recorded daily operational loss',
        lines: [{ productId: p.id, unitId: p.unit_id, quantity: 1 }],
      });
      const submitted = await consumption.submit(
        businessId,
        branchId,
        storekeeper,
        loss.id,
      );
      if (submitted.status === 'APPROVED')
        await consumption.post(businessId, branchId, manager, loss.id);
    }
    if (dayIndex % 8 === 0) await stockCount(day);
    const preview = await shifts.preview(
      businessId,
      branchId,
      staffMember,
      shift.id,
    );
    const cashDrop =
      Math.floor(Math.max(0, Number(preview.expectedCash) - 80000) / 10000) *
      10000;
    if (cashDrop > 0)
      await shifts.movement(businessId, branchId, staffMember, shift.id, {
        movementType: 'CASH_DROP',
        amount: cashDrop,
        reason: 'End of day bank deposit',
      });
    const final = await shifts.preview(
      businessId,
      branchId,
      staffMember,
      shift.id,
    );
    await shifts.close(
      businessId,
      branchId,
      staffMember,
      shift.id,
      {
        paymentCounts: final.paymentSummaries.map((p) => ({
          paymentMethodId: p.payment_method_id,
          countedAmount: Number(p.expected_amount),
        })),
        closingNotes: `Demo trading day ${day}`,
      },
      `history-close-${day}`,
    );
    await backdate(cutoff, day, orderTimes, shift.id);
    console.log(`${day}: ${count} orders, shift ${shift.shift_number} closed`);
    return true;
  });
}

async function finishAccounting() {
  const missing = await db.query(
    `SELECT e.*,to_char(e.expense_date,'YYYY-MM-DD') AS "day" FROM expenses e WHERE e.business_id=$1 AND e.status='POSTED' AND NOT EXISTS(SELECT 1 FROM financial_transactions f WHERE f.business_id=e.business_id AND f.source_document_id=e.id AND f.source_module='EXPENSES')`,
    [businessId],
  );
  for (const e of missing)
    await inDay(async (cutoff) => {
      await accounting.postOperational(businessId, branchId, manager.sub, {
        sourceModule: 'EXPENSES',
        sourceDocumentType: 'EXPENSE',
        sourceDocumentId: e.id,
        sourceDocumentNumber: e.document_number,
        postingDate: e.day,
        description: e.description,
        debitAccountNumber: '6900',
        creditAccountNumber: '1100',
        amount: Number(e.amount),
      });
      await backdate(cutoff, e.day, [], null);
    });
}

async function seedReconciliation() {
  let [account] = await db.query(
    `SELECT id FROM reconciliation_accounts WHERE business_id=$1 AND code='DEMO-MPESA'`,
    [businessId],
  );
  if (!account)
    account = await reconciliation.createAccount(businessId, accountant, {
      code: 'DEMO-MPESA',
      name: 'M-Pesa Merchant Collections',
      accountType: 'MOBILE_MONEY',
      paymentMethodId: method('M_PESA'),
      providerName: 'M-Pesa',
      accountReferenceMasked: '***8421',
      matchingToleranceAmount: 0,
    });
  const months = [...new Set(days.map((day) => day.slice(0, 7)))];
  for (const month of months) {
    const from = month === startDay.slice(0, 7) ? startDay : `${month}-01`;
    const next = new Date(`${month}-01T12:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const to =
      month === today.slice(0, 7) ? today : next.toISOString().slice(0, 10);
    const [{ count }] = await db.query(
      `SELECT count(*)::int count FROM payment_reconciliation_sessions WHERE business_id=$1 AND reconciliation_account_id=$2 AND period_from=$3::timestamptz`,
      [businessId, account.id, at(from, 0)],
    );
    if (count) continue;
    await inDay(async (cutoff) => {
      const session = await reconciliation.createSession(
        businessId,
        branchId,
        accountant,
        { accountId: account.id, periodFrom: at(from, 0), periodTo: at(to, 0) },
      );
      await reconciliation.loadExpected(businessId, accountant, session.id);
      const entries = await db.query(
        `SELECT * FROM reconciliation_expected_entries WHERE reconciliation_session_id=$1 ORDER BY transaction_date`,
        [session.id],
      );
      const partial = month === today.slice(0, 7);
      for (const [index, e] of entries.entries()) {
        if (partial && index % 5 === 0) continue;
        await reconciliation.addStatement(
          businessId,
          branchId,
          accountant,
          session.id,
          {
            transactionDate: e.transaction_date,
            externalReference: e.payment_reference,
            description: 'Merchant collection',
            grossAmount: Number(e.amount),
            sourceRowNumber: index + 1,
          },
        );
      }
      await reconciliation.autoMatch(businessId, accountant, session.id);
      await db.query(
        `UPDATE payment_reconciliation_sessions SET expected_amount=(SELECT coalesce(sum(amount),0) FROM reconciliation_expected_entries WHERE reconciliation_session_id=$1),confirmed_amount=(SELECT coalesce(sum(net_amount),0) FROM reconciliation_statement_lines WHERE reconciliation_session_id=$1),matched_amount=(SELECT coalesce(sum(matched_amount),0) FROM reconciliation_matches WHERE reconciliation_session_id=$1),variance_amount=(SELECT coalesce(sum(amount),0) FROM reconciliation_expected_entries WHERE reconciliation_session_id=$1 AND match_status<>'MATCHED') WHERE id=$1`,
        [session.id],
      );
      await reconciliation.startReview(businessId, accountant, session.id);
      if (!partial)
        await reconciliation.complete(businessId, owner, session.id, {
          notes: 'Merchant collections matched against statement',
        });
      await backdate(cutoff, dateOffset(to, -1), [], null);
    });
    console.log(`Reconciliation: ${month}`);
  }
}

async function seedApprovalHistory() {
  let [workflow] = await db.query(
    `SELECT id FROM approval_workflows WHERE business_id=$1 AND code='DEMO-LOSS-REVIEW'`,
    [businessId],
  );
  if (!workflow)
    workflow = await inDay(async () =>
      approvals.createWorkflow(businessId, owner, {
        code: 'DEMO-LOSS-REVIEW',
        name: 'Operational loss review',
        documentType: 'CONTROLLED_CONSUMPTION',
        triggerType: 'ALWAYS',
        priority: 20,
        steps: [
          {
            stepNumber: 1,
            name: 'Manager review',
            approverType: 'USER',
            userId: manager.sub,
          },
        ],
      }),
    );
  for (let i = 0; i < 8; i++) {
    const reference = `HISTORY-LOSS-REVIEW-${i + 1}`;
    const [prior] = await db.query(
      `SELECT id FROM controlled_consumptions WHERE business_id=$1 AND event_reference=$2`,
      [businessId, reference],
    );
    if (prior) continue;
    const day = dateOffset(today, -8 + i);
    await inDay(async (cutoff) => {
      const p = products[i % products.length];
      const reason = reasons.find(
        (r) =>
          r.code ===
          (p.location_code === 'BAR' ? 'BROKEN_BOTTLE' : 'FOOD_SPOILAGE'),
      );
      const doc = await consumption.create(businessId, branchId, storekeeper, {
        stockLocationId: p.location_id,
        reasonId: reason.id,
        eventReference: reference,
        notes: 'Routine loss incident awaiting manager verification',
        lines: [{ productId: p.id, unitId: p.unit_id, quantity: 1 }],
      });
      const submitted = await consumption.submit(
        businessId,
        branchId,
        storekeeper,
        doc.id,
      );
      if (i < 5) {
        await approvals.action(
          businessId,
          manager,
          submitted.approval_request_id,
          'APPROVED',
          'Confirmed during daily stock review',
        );
        await consumption.post(businessId, branchId, manager, doc.id);
      } else
        for (const user of [manager, owner])
          await db.query(
            `INSERT INTO notifications(business_id,branch_id,user_id,event_type,severity,title,message,reference_type,reference_id,deduplication_key) VALUES($1,$2,$3,'APPROVAL_PENDING','WARNING','Loss approval required',$4,'approval_request',$5,$6) ON CONFLICT DO NOTHING`,
            [
              businessId,
              branchId,
              user.sub,
              `${p.name}: ${doc.document_number} is awaiting approval`,
              submitted.approval_request_id,
              `${reference}-${user.sub}`,
            ],
          );
      await backdate(cutoff, day, [], null);
    });
  }
}

async function finishVarianceReviews() {
  const rows = await db.query(
    `SELECT id,variance_date::date::text AS "day",source_id FROM inventory_variance_sessions WHERE business_id=$1 AND session_number LIKE 'VAR-%' AND status='DRAFT' ORDER BY variance_date`,
    [businessId],
  );
  for (const [index, row] of rows.entries())
    await inDay(async (cutoff) => {
      const detail = await variance.calculate(businessId, manager, row.id);
      if (index % 3 === 0)
        await variance.investigation(businessId, manager, row.id, {
          notes: 'Shortage under review with station team',
        });
      else if (index % 3 === 1) {
        for (const line of detail.lines)
          await variance.resolveLine(businessId, line.id, {
            resolutionType: 'NO_ADJUSTMENT',
            documentType: 'STOCK_COUNT',
            documentId: row.source_id,
          });
        await variance.resolve(businessId, manager, row.id);
      }
      await db.query(
        `UPDATE inventory_variance_sessions SET updated_at=$2::timestamptz,resolved_at=CASE WHEN resolved_at IS NULL THEN NULL ELSE $2::timestamptz END WHERE id=$1`,
        [row.id, at(row.day, 21)],
      );
      await backdate(cutoff, row.day, [], null);
    });
}

async function seedBeverageHistory() {
  const p = products.find((x) => x.sku === 'LAGER500');
  const [{ id: ml }] = await db.query(
    `SELECT id FROM units_of_measure WHERE code='MILLILITRE' AND business_id IS NULL LIMIT 1`,
  );
  const [config] = await db.query(
    `SELECT id FROM beverage_product_configs WHERE business_id=$1 AND product_id=$2`,
    [businessId, p.id],
  );
  if (!config) {
    await beverage.saveConfig(businessId, {
      productId: p.id,
      volumeUnitId: ml,
      containerVolume: 500,
      controlType: 'POUR_CONTROLLED',
      defaultOpenLocationId: barLocation,
      measurementMethod: 'EXACT_VOLUME',
    });
    await beverage.createPour(businessId, p.id, {
      code: 'TASTER100',
      name: '100 ml sample',
      volume: 100,
      volumeUnitId: ml,
      baseVolumeMl: 100,
      isDefault: true,
    });
  }
  for (let i = 0; i < 7; i++) {
    const ref = `DEMO-BVG-${i + 1}`;
    if (
      (
        await db.query(
          `SELECT id FROM open_beverage_containers WHERE business_id=$1 AND container_reference=$2`,
          [businessId, ref],
        )
      ).length
    )
      continue;
    const day = dateOffset(today, -8 + i);
    await inDay(async (cutoff) => {
      const bottle = await beverage.open(businessId, branchId, bartender, {
        productId: p.id,
        stockLocationId: barLocation,
        containerReference: ref,
      });
      const volume = i < 6 ? 400 : 200;
      const entries = await beverage.consume(businessId, branchId, bartender, {
        productId: p.id,
        stockLocationId: barLocation,
        volumeMl: volume,
        consumptionType: 'TASTING',
        sourceType: 'DEMO_HISTORY',
        sourceId: bottle.id,
      });
      await beverage.measure(businessId, branchId, bartender, bottle.id, {
        measurementMethod: 'EXACT_VOLUME',
        actualVolumeMl: 500 - volume,
        notes: 'End of service bottle check',
      });
      let cost = entries.reduce((sum, e) => sum + Number(e.cost_amount), 0);
      if (i < 6) {
        const remainder = await beverage.consume(
          businessId,
          branchId,
          bartender,
          {
            productId: p.id,
            stockLocationId: barLocation,
            volumeMl: 100,
            consumptionType: 'SPILLAGE',
            sourceType: 'DEMO_HISTORY',
            sourceId: bottle.id,
          },
        );
        cost += remainder.reduce((sum, e) => sum + Number(e.cost_amount), 0);
      }
      await accounting.postOperational(businessId, branchId, manager.sub, {
        sourceModule: 'BEVERAGE_CONTROL',
        sourceDocumentType: 'BEVERAGE_CONTAINER',
        sourceDocumentId: bottle.id,
        sourceDocumentNumber: ref,
        postingDate: day,
        description: 'Beverage samples and recorded spillage',
        debitAccountNumber: '6700',
        creditAccountNumber: '1200',
        amount: cost,
      });
      await backdate(cutoff, day, [], null);
    });
  }
}

async function seedLiveDay() {
  let [existing] = await db.query(
    `SELECT id,status FROM cashier_shifts WHERE business_id=$1 AND opening_idempotency_key=$2`,
    [businessId, `history-live-${today}`],
  );
  async function recordLiveExpense(shiftId) {
    const description = 'Demo morning stock delivery transport';
    if (
      (
        await db.query(
          `SELECT id FROM expenses WHERE business_id=$1 AND cashier_shift_id=$2 AND description=$3`,
          [businessId, shiftId, description],
        )
      ).length
    )
      return;
    const category = categories.find((c) => c.code === 'TRANSPORT');
    const e = await expenses.create(businessId, branchId, cashier.sub, {
      expenseCategoryId: category.id,
      cashierShiftId: shiftId,
      paymentMethodId: method('CASH'),
      expenseDate: today,
      description,
      amount: 8000,
    });
    await expenses.post(businessId, e.id, manager.sub);
  }
  if (existing) {
    if (existing.status === 'OPEN')
      await inDay(() => recordLiveExpense(existing.id));
    return;
  }
  await inDay(async () => {
    randomState = Number(today.replaceAll('-', ''));
    const shift = await shifts.open(
      businessId,
      branchId,
      cashier.sub,
      100000,
      `history-live-${today}`,
    );
    for (let i = 0; i < 5; i++) await sell(today, i, shift, cashier);
    for (let i = 0; i < 2; i++) {
      const order = await pos.createOrder(cashier, {
        branchId,
        stockLocationId: barLocation,
        shiftId: shift.id,
        orderType: 'DINE_IN',
        tableId: tables[i].id,
        notes: 'Demo active service',
      });
      const chosen = [
        products.find((p) => p.sku === 'LAGER500'),
        products.find((p) => p.sku === (i === 0 ? 'CHIPS' : 'MISHKAKI')),
      ];
      await pos.addLines(
        cashier,
        order.id,
        chosen.map((p) => ({ menuItemId: p.menu_item_id, quantity: 2 })),
      );
      const tickets = await pos.send(cashier, order.id);
      if (i === 1)
        for (const ticket of tickets) {
          const [{ code }] = await db.query(
            `SELECT code FROM preparation_stations WHERE id=$1`,
            [ticket.preparation_station_id],
          );
          const preparer = code === 'BAR' ? bartender : kitchen;
          for (const status of ['ACCEPTED', 'PREPARING', 'READY'])
            await fulfilment.transition(
              businessId,
              ticket.id,
              preparer.sub,
              status,
            );
        }
    }
    await recordLiveExpense(shift.id);
    console.log(
      `Live service: 5 sample orders and 2 active orders in ${shift.shift_number}`,
    );
  });
}

try {
  await prepare();
  for (const [index, day] of days.entries()) await seedDay(day, index);
  await finishAccounting();
  await seedReconciliation();
  await seedApprovalHistory();
  await finishVarianceReviews();
  await seedBeverageHistory();
  await seedLiveDay();
  console.log(
    `Completed ${days.length} trading days for Mwanza Lakeside Tavern (${startDay} through ${dateOffset(today, -1)})`,
  );
} finally {
  await app.close();
}
