import 'dotenv/config';
import { JwtService } from '@nestjs/jwt';
import pg from 'pg';

const { Pool } = pg;
const businessId =
  process.env.POS_WORKFLOW_BUSINESS_ID ??
  '959c5833-badd-4f89-a994-04c5fb51bfe4';
const apiBase =
  process.env.POS_WORKFLOW_API_URL ??
  `http://127.0.0.1:${process.env.PORT ?? 3000}/${process.env.API_PREFIX ?? 'api'}`;
const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 5432),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});
const jwt = new JwtService();
const results = [];

function pass(name, detail = '') {
  results.push({ status: 'PASS', name, detail });
}

function fail(name, detail) {
  results.push({ status: 'FAIL', name, detail });
  throw new Error(`${name}: ${detail}`);
}

async function request(path, token, options = {}) {
  let response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    const cause = error?.cause?.code ?? error?.cause?.message ?? error.message;
    throw new Error(
      `Cannot connect to ${apiBase}. Start the backend with "npm run start:dev" before running this test (${cause}).`,
    );
  }
  const payload = await response.json().catch(() => ({}));
  if (options.expectedStatus) {
    if (response.status !== options.expectedStatus) {
      throw new Error(
        `${options.method ?? 'GET'} ${path}: expected ${options.expectedStatus}, received ${response.status} ${JSON.stringify(payload)}`,
      );
    }
  } else if (!response.ok) {
    throw new Error(
      `${options.method ?? 'GET'} ${path}: ${response.status} ${JSON.stringify(payload)}`,
    );
  }
  return { status: response.status, data: payload.data, payload };
}

async function tabTotals(tabId) {
  const { rows } = await pool.query(
    `SELECT total_amount::float total,balance_due::float balance,status
     FROM sales_tabs WHERE id=$1`,
    [tabId],
  );
  return rows[0];
}

async function createAndSend({
  token,
  branchId,
  stockLocationId,
  shiftId,
  orderType = 'BAR_COUNTER',
  tableId,
  menuItems,
}) {
  const created = await request('/pos/orders', token, {
    method: 'POST',
    body: {
      branchId,
      stockLocationId,
      shiftId,
      orderType,
      ...(tableId ? { tableId } : {}),
    },
  });
  const order = created.data;
  await request(`/pos/orders/${order.id}/lines/batch`, token, {
    method: 'POST',
    body: { lines: menuItems.map((menuItemId) => ({ menuItemId, quantity: 1 })) },
  });
  const sent = await request(`/pos/orders/${order.id}/send`, token, {
    method: 'POST',
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
  return { order, tabId: order.tab.id, tickets: sent.data };
}

async function settleAndClose({ token, orderId, shiftId, payments, tendered, key }) {
  const paid = await request(`/pos/orders/${orderId}/payments`, token, {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: {
      shiftId,
      payments,
      ...(tendered ? { amountTendered: tendered } : {}),
    },
  });
  const closed = await request(`/pos/orders/${orderId}/close`, token, {
    method: 'POST',
  });
  return { paid: paid.data, receipt: closed.data };
}

async function run() {
  const { rows: contexts } = await pool.query(
    `SELECT b.id business_id,br.id branch_id,u.id user_id,bu.id membership_id
     FROM businesses b JOIN branches br ON br.business_id=b.id AND br.is_main_branch=true
     JOIN business_users bu ON bu.business_id=b.id AND bu.is_owner=true AND bu.is_active=true
     JOIN users u ON u.id=bu.user_id
     WHERE b.id=$1 AND br.status='ACTIVE' AND br.deleted_at IS NULL LIMIT 1`,
    [businessId],
  );
  const context = contexts[0];
  if (!context) fail('Fixture context', 'Business owner or active branch missing');

  const { rows: limitedRows } = await pool.query(
    `SELECT u.id user_id,bu.id membership_id
     FROM users u JOIN business_users bu ON bu.user_id=u.id
     WHERE bu.business_id=$1 AND u.email=$2 AND bu.is_active=true`,
    [businessId, `pos.limited.${businessId}@test.grillq.local`],
  );
  const limited = limitedRows[0];
  const commonClaims = {
    platformRole: 'STANDARD_USER',
    businessId,
    branchId: context.branch_id,
    tokenType: 'access',
  };
  const ownerToken = await jwt.signAsync(
    {
      ...commonClaims,
      sub: context.user_id,
      membershipId: context.membership_id,
      isBusinessOwner: true,
    },
    { secret: process.env.JWT_ACCESS_SECRET, expiresIn: '30m' },
  );
  const limitedToken = await jwt.signAsync(
    {
      ...commonClaims,
      sub: limited.user_id,
      membershipId: limited.membership_id,
      isBusinessOwner: false,
    },
    { secret: process.env.JWT_ACCESS_SECRET, expiresIn: '30m' },
  );

  const tables = await request(
    `/pos/tables?branchId=${context.branch_id}`,
    ownerToken,
  );
  if (tables.data.items.length < 2) fail('POS tables', 'Expected at least two tables');
  pass('Select branch and table', `${tables.data.items.length} tables available`);

  let shift;
  const current = await request('/shifts/current', ownerToken, {
    expectedStatus: 404,
  }).catch(() => null);
  if (!current) {
    const existing = await fetch(`${apiBase}/shifts/current`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    if (existing.ok) shift = (await existing.json()).data;
  }
  if (!shift) {
    shift = (
      await request('/shifts/open', ownerToken, {
        method: 'POST',
        body: { openingFloat: 100000 },
      })
    ).data;
  }
  pass('Open shift and enter opening float', shift.shift_number ?? shift.shiftNumber);

  const initialized = await request(
    `/pos/initialize?branchId=${context.branch_id}`,
    ownerToken,
  );
  if (initialized.data.shift?.id !== shift.id) fail('Open POS', 'Open shift not returned');
  pass('Open POS', initialized.data.stockLocation.name);

  const menu = await request(
    `/pos/menu?branchId=${context.branch_id}&stockLocationId=${initialized.data.stockLocation.id}&limit=30`,
    ownerToken,
  );
  const beer = menu.data.items.find((item) => item.name.includes('Lager'));
  const chips = menu.data.items.find((item) => item.name === 'Chips');
  const soda = menu.data.items.find((item) => item.name.includes('Soda'));
  if (!beer || !chips || !soda) fail('Add products', 'Expected seeded menu items');
  pass('Select order type and add products', `${menu.data.items.length} menu items loaded`);

  const { rows: beforeRows } = await pool.query(
    `SELECT product_id,quantity_on_hand::float quantity
     FROM inventory_balances WHERE business_id=$1 AND branch_id=$2`,
    [businessId, context.branch_id],
  );
  const inventoryBefore = new Map(beforeRows.map((row) => [row.product_id, row.quantity]));

  const first = await createAndSend({
    token: ownerToken,
    branchId: context.branch_id,
    stockLocationId: initialized.data.stockLocation.id,
    shiftId: shift.id,
    orderType: 'DINE_IN',
    tableId: tables.data.items.find((table) => table.status === 'AVAILABLE')?.id,
    menuItems: [beer.menuItemId, chips.menuItemId],
  });
  pass('Send dine-in order', first.order.order_number);

  const replayTickets = await request(`/pos/orders/${first.order.id}/send`, ownerToken, {
    method: 'POST',
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
  if (replayTickets.data.length !== first.tickets.length) {
    fail('Repeated send is idempotent', 'Ticket count changed');
  }
  pass('Repeated send is idempotent', `${first.tickets.length} tickets retained`);

  const tickets = await request('/fulfilment/tickets?limit=100', ownerToken);
  const firstTicketIds = new Set(first.tickets.map((ticket) => ticket.id));
  const orderTickets = tickets.data.filter((ticket) => firstTicketIds.has(ticket.id));
  const stations = new Set(orderTickets.map((ticket) => ticket.station_type));
  if (!stations.has('BAR') || !stations.has('KITCHEN')) {
    fail('Kitchen and bar tickets', `Stations received: ${[...stations].join(', ')}`);
  }
  pass('Verify kitchen and bar tickets', `${orderTickets.length} station tickets`);
  for (const ticket of orderTickets) {
    for (const action of ['accept', 'start', 'ready', 'complete']) {
      await request(`/fulfilment/tickets/${ticket.id}/${action}`, ownerToken, {
        method: 'POST',
      });
    }
  }
  pass('Update preparation status', 'All tickets completed');

  const firstTotal = await tabTotals(first.tabId);
  const tendered = Math.ceil(firstTotal.total / 1000) * 1000 + 1000;
  const firstKey = `workflow-cash-${crypto.randomUUID()}`;
  const firstSettlement = await settleAndClose({
    token: ownerToken,
    orderId: first.order.id,
    shiftId: shift.id,
    payments: [{ method: 'CASH', amount: firstTotal.total }],
    tendered,
    key: firstKey,
  });
  const change = Number(firstSettlement.paid.payments[0].change_amount);
  if (change !== tendered - firstTotal.total) fail('Calculate change', `Unexpected change ${change}`);
  pass('Receive full cash payment and calculate change', `TZS ${change}`);
  const receipt = await request(`/pos/orders/${first.order.id}/receipt`, ownerToken);
  if (!receipt.data.receiptNumber) fail('Print receipt', 'Receipt number missing');
  pass('Print receipt', receipt.data.receiptNumber);

  const replay = await request(`/pos/orders/${first.order.id}/payments`, ownerToken, {
    method: 'POST',
    expectedStatus: 409,
    headers: { 'Idempotency-Key': firstKey },
    body: {
      shiftId: shift.id,
      payments: [{ method: 'CASH', amount: firstTotal.total }],
      amountTendered: tendered,
    },
  });
  if (replay.status !== 409) fail('Repeated payment protection', 'Closed transaction was duplicated');
  const duplicateCount = await pool.query(
    `SELECT count(*)::int count FROM order_payments
     WHERE business_id=$1 AND idempotency_key LIKE $2||'-%'`,
    [businessId, firstKey],
  );
  if (duplicateCount.rows[0].count !== 1) fail('Repeated payment protection', 'Duplicate payment row found');
  pass('Repeated payment does not duplicate transaction', 'One payment row retained');

  const split = await createAndSend({
    token: ownerToken,
    branchId: context.branch_id,
    stockLocationId: initialized.data.stockLocation.id,
    shiftId: shift.id,
    menuItems: [soda.menuItemId, chips.menuItemId],
  });
  const splitTotal = await tabTotals(split.tabId);
  const cashPart = Math.floor(splitTotal.total / 2);
  await settleAndClose({
    token: ownerToken,
    orderId: split.order.id,
    shiftId: shift.id,
    payments: [
      { method: 'CASH', amount: cashPart },
      { method: 'M_PESA', amount: splitTotal.total - cashPart, reference: `MP-${Date.now()}` },
    ],
    tendered: cashPart,
    key: `workflow-split-${crypto.randomUUID()}`,
  });
  pass('Process split payment', 'Cash and M-Pesa accepted');

  const tabOrder = await createAndSend({
    token: ownerToken,
    branchId: context.branch_id,
    stockLocationId: initialized.data.stockLocation.id,
    shiftId: shift.id,
    menuItems: [beer.menuItemId],
  });
  const openedTab = await request(`/pos/orders/${tabOrder.order.id}/open-tab`, ownerToken, {
    method: 'POST',
  });
  if (openedTab.data.status !== 'OPEN') fail('Open tab', `Unexpected status ${openedTab.data.status}`);
  const openTabTotal = await tabTotals(tabOrder.tabId);
  await settleAndClose({
    token: ownerToken,
    orderId: tabOrder.order.id,
    shiftId: shift.id,
    payments: [{ method: 'CASH', amount: openTabTotal.total }],
    tendered: openTabTotal.total,
    key: `workflow-tab-${crypto.randomUUID()}`,
  });
  pass('Open and settle tab', tabOrder.order.order_number);

  const discounted = await createAndSend({
    token: ownerToken,
    branchId: context.branch_id,
    stockLocationId: initialized.data.stockLocation.id,
    shiftId: shift.id,
    menuItems: [chips.menuItemId],
  });
  const permitted = await request(`/pos/orders/${discounted.order.id}/discount`, ownerToken, {
    method: 'POST',
    body: { discountType: 'PERCENTAGE', discountValue: 5, reason: 'Workflow permitted discount' },
  });
  if (!permitted.data.id) fail('Permitted discount', 'Discount was not recorded');
  const discountedTotal = await tabTotals(discounted.tabId);
  await settleAndClose({
    token: ownerToken,
    orderId: discounted.order.id,
    shiftId: shift.id,
    payments: [{ method: 'CASH', amount: discountedTotal.total }],
    tendered: discountedTotal.total,
    key: `workflow-discount-${crypto.randomUUID()}`,
  });
  pass('Apply permitted discount', '5% discount recorded');

  const excessive = await createAndSend({
    token: ownerToken,
    branchId: context.branch_id,
    stockLocationId: initialized.data.stockLocation.id,
    shiftId: shift.id,
    menuItems: [soda.menuItemId],
  });
  const approval = await request(`/pos/orders/${excessive.order.id}/discount`, ownerToken, {
    method: 'POST',
    body: { discountType: 'PERCENTAGE', discountValue: 25, reason: 'Workflow excessive discount' },
  });
  if (!approval.data.approvalRequired || !approval.data.approvalRequestId) {
    fail('Excessive discount approval', 'Approval request was not created');
  }
  pass('Request approval for excessive discount', approval.data.approvalRequestId);
  await request(`/pos/orders/${excessive.order.id}/void`, ownerToken, {
    method: 'POST',
    body: { reason: 'Clean up approval test order' },
  });

  const voided = await createAndSend({
    token: ownerToken,
    branchId: context.branch_id,
    stockLocationId: initialized.data.stockLocation.id,
    shiftId: shift.id,
    menuItems: [soda.menuItemId],
  });
  const voidResponse = await request(`/pos/orders/${voided.order.id}/void`, ownerToken, {
    method: 'POST',
    body: { reason: 'Customer cancelled before payment' },
  });
  if (voidResponse.data.status !== 'VOIDED') fail('Void unpaid order', 'Order not voided');
  pass('Void unpaid order', voided.order.order_number);

  const protectedOrder = await request('/pos/orders', ownerToken, {
    method: 'POST',
    body: {
      branchId: context.branch_id,
      stockLocationId: initialized.data.stockLocation.id,
      shiftId: shift.id,
      orderType: 'BAR_COUNTER',
    },
  });
  await request(`/pos/orders/${protectedOrder.data.id}/void`, limitedToken, {
    method: 'POST',
    expectedStatus: 403,
    body: { reason: 'Unauthorized attempt' },
  });
  pass('Prevent unauthorized void', 'Limited role received 403');
  await request(`/pos/orders/${protectedOrder.data.id}/void`, ownerToken, {
    method: 'POST',
    body: { reason: 'Clean up authorization test order' },
  });

  const { rows: afterRows } = await pool.query(
    `SELECT product_id,quantity_on_hand::float quantity
     FROM inventory_balances WHERE business_id=$1 AND branch_id=$2`,
    [businessId, context.branch_id],
  );
  const consumed = afterRows.some(
    (row) => inventoryBefore.has(row.product_id) && row.quantity < inventoryBefore.get(row.product_id),
  );
  if (!consumed) fail('Inventory consumption', 'No stock quantity decreased');
  pass('Verify inventory consumption', 'Closed sales reduced stock');

  await request(`/shifts/${shift.id}/cash-movements`, ownerToken, {
    method: 'POST',
    body: { movementType: 'CASH_IN', amount: 5000, reason: 'Workflow petty cash top-up' },
  });
  pass('Record cash movement', 'TZS 5,000 cash-in');

  const outsideBranch = await pool.query(
    `SELECT id FROM branches WHERE business_id<>$1 AND status='ACTIVE'
     AND deleted_at IS NULL LIMIT 1`,
    [businessId],
  );
  await request(`/pos/tables?branchId=${outsideBranch.rows[0].id}`, ownerToken, {
    expectedStatus: 403,
  });
  pass('Confirm tenant and branch isolation', 'Foreign branch received 403');

  const preview = await request(`/shifts/${shift.id}/closing-preview`, ownerToken, {
    method: 'POST',
  });
  const counts = preview.data.paymentSummaries.map((summary) => ({
    paymentMethodId: summary.payment_method_id,
    countedAmount:
      summary.code === 'CASH'
        ? Number(preview.data.expectedCash)
        : Number(summary.expected_amount),
  }));
  const closedShift = await request(`/shifts/${shift.id}/close`, ownerToken, {
    method: 'POST',
    body: { paymentCounts: counts, closingNotes: 'Automated POS workflow test' },
  });
  const persistedClose = await pool.query(
    `SELECT status,cash_variance::float variance,
            expected_cash::float expected,counted_cash::float counted
     FROM cashier_shifts WHERE id=$1 AND business_id=$2`,
    [shift.id, businessId],
  );
  const closed = persistedClose.rows[0];
  if (
    closedShift.status !== 201 ||
    closed?.status !== 'CLOSED' ||
    Number(closed?.variance) !== 0 ||
    Number(closed?.expected) !== Number(closed?.counted)
  ) {
    fail(
      'Close shift difference',
      `status=${closed?.status} expected=${closed?.expected} counted=${closed?.counted} variance=${closed?.variance}`,
    );
  }
  pass('Close shift and verify declared difference', 'Cash variance TZS 0');
}

try {
  await run();
} catch (error) {
  results.push({ status: 'FAIL', name: 'Workflow stopped', detail: error.message });
  process.exitCode = 1;
} finally {
  console.table(results);
  console.log(JSON.stringify({ businessId, apiBase, results }, null, 2));
  await pool.end();
}
