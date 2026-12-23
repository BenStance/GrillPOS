import { ForbiddenException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { DashboardSupportService } from './dashboard-support.service.js';
import {
  DashboardGroupBy,
  DashboardPeriod,
  type DashboardFilterDto,
  type DashboardTrendDto,
  type TopSellingItemsDto,
  TopItemSort,
} from './dto/dashboard-filter.dto.js';

@Injectable()
export class BusinessDashboardService {
  constructor(
    private readonly db: DataSource,
    private readonly support: DashboardSupportService,
  ) {}

  async summary(user: AuthUser, query: DashboardFilterDto) {
    const scope = await this.scope(user, query);
    const r = this.support.resolve(query, DashboardPeriod.TODAY);
    const values = [scope.businessId, scope.branchIds, r.from, r.toExclusive];
    const previous = [scope.businessId, scope.branchIds, r.previousFrom, r.previousToExclusive];
    const [sales, priorSales, expenses, priorExpenses, stock, shifts] = await Promise.all([
      this.db.query(`SELECT coalesce(sum(total_amount),0) value,count(*)::int transactions,coalesce(avg(total_amount),0) "averageTicket" FROM receipts WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND issued_at >= $3 AND issued_at < $4`, values),
      this.db.query(`SELECT coalesce(sum(total_amount),0) value FROM receipts WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND issued_at >= $3 AND issued_at < $4`, previous),
      this.db.query(`SELECT coalesce(sum(amount),0) value FROM expenses WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND status='POSTED' AND expense_date >= $3 AND expense_date < $4`, values),
      this.db.query(`SELECT coalesce(sum(amount),0) value FROM expenses WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND status='POSTED' AND expense_date >= $3 AND expense_date < $4`, previous),
      this.db.query(`SELECT count(DISTINCT ib.product_id) FILTER(WHERE ib.available_quantity<=p.minimum_stock)::int "lowStockItems",coalesce(sum(ib.inventory_value),0) "inventoryValue" FROM inventory_balances ib JOIN products p ON p.id=ib.product_id WHERE ib.business_id=$1 AND ib.branch_id=ANY($2::uuid[])`, [scope.businessId, scope.branchIds]),
      this.db.query(`SELECT count(*) FILTER(WHERE status='OPEN')::int open,count(*) FILTER(WHERE status='CLOSING')::int closing FROM cashier_shifts WHERE business_id=$1 AND branch_id=ANY($2::uuid[])`, [scope.businessId, scope.branchIds]),
    ]);
    const revenue = this.support.number(sales[0]?.value);
    const expense = this.support.number(expenses[0]?.value);
    return {
      period: this.support.period(r),
      sales: { ...this.support.statistic(revenue, priorSales[0]?.value), transactions: this.support.number(sales[0]?.transactions), averageTicket: this.support.number(sales[0]?.averageTicket) },
      expenses: this.support.statistic(expense, priorExpenses[0]?.value),
      profit: this.support.statistic(revenue - expense, this.support.number(priorSales[0]?.value) - this.support.number(priorExpenses[0]?.value)),
      inventory: { lowStockItems: this.support.number(stock[0]?.lowStockItems), value: this.support.number(stock[0]?.inventoryValue) },
      shifts: shifts[0] ?? { open: 0, closing: 0 },
    };
  }

  async salesTrend(user: AuthUser, query: DashboardTrendDto) {
    const { range, params } = await this.params(user, query, DashboardPeriod.THIS_MONTH);
    const group = this.group(query.groupBy ?? DashboardGroupBy.DAY);
    const rows = await this.db.query(`SELECT to_char(date_trunc('${group.unit}',issued_at AT TIME ZONE $5),'${group.format}') label,coalesce(sum(total_amount),0) revenue,count(*)::int transactions FROM receipts WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND issued_at >= $3 AND issued_at < $4 GROUP BY 1 ORDER BY 1`, [...params, range.timezone]);
    return this.chart(rows, range, ['revenue', 'transactions']);
  }

  async salesByCategory(user: AuthUser, query: DashboardFilterDto) {
    const { range, params } = await this.params(user, query);
    const rows = await this.db.query(`SELECT c.id "categoryId",c.name label,coalesce(sum(rl.line_total),0) value,coalesce(sum(rl.quantity),0) quantity FROM receipt_lines rl JOIN receipts r ON r.id=rl.receipt_id JOIN products p ON p.id=rl.product_id JOIN product_categories c ON c.id=p.category_id WHERE r.business_id=$1 AND r.branch_id=ANY($2::uuid[]) AND r.issued_at >= $3 AND r.issued_at < $4 GROUP BY c.id ORDER BY value DESC`, params);
    return { period: this.support.period(range), currency: 'TZS', items: this.numeric(rows, ['value', 'quantity']) };
  }

  async topSellingItems(user: AuthUser, query: TopSellingItemsDto) {
    const { range, params } = await this.params(user, query);
    const order = query.sortBy === TopItemSort.QUANTITY ? 'quantity' : 'revenue';
    const rows = await this.db.query(`SELECT p.id "productId",p.name,p.sku,coalesce(sum(rl.quantity),0) quantity,coalesce(sum(rl.line_total),0) revenue FROM receipt_lines rl JOIN receipts r ON r.id=rl.receipt_id JOIN products p ON p.id=rl.product_id WHERE r.business_id=$1 AND r.branch_id=ANY($2::uuid[]) AND r.issued_at >= $3 AND r.issued_at < $4 GROUP BY p.id ORDER BY ${order} DESC LIMIT $5`, [...params, query.limit]);
    return { period: this.support.period(range), currency: 'TZS', items: this.numeric(rows, ['quantity', 'revenue']) };
  }

  async paymentMethods(user: AuthUser, query: DashboardFilterDto) {
    const { range, params } = await this.params(user, query);
    const rows = await this.db.query(`SELECT rp.payment_method_name label,coalesce(sum(rp.amount),0) value,count(*)::int transactions FROM receipt_payments rp JOIN receipts r ON r.id=rp.receipt_id WHERE r.business_id=$1 AND r.branch_id=ANY($2::uuid[]) AND r.issued_at >= $3 AND r.issued_at < $4 GROUP BY rp.payment_method_name ORDER BY value DESC`, params);
    return { period: this.support.period(range), currency: 'TZS', items: this.numeric(rows, ['value', 'transactions']) };
  }

  async expensesTrend(user: AuthUser, query: DashboardTrendDto) {
    const { range, params } = await this.params(user, query, DashboardPeriod.THIS_MONTH);
    const group = this.group(query.groupBy ?? DashboardGroupBy.DAY);
    const rows = await this.db.query(`SELECT to_char(date_trunc('${group.unit}',expense_date AT TIME ZONE $5),'${group.format}') label,coalesce(sum(amount),0) expenses,count(*)::int transactions FROM expenses WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND status='POSTED' AND expense_date >= $3 AND expense_date < $4 GROUP BY 1 ORDER BY 1`, [...params, range.timezone]);
    return this.chart(rows, range, ['expenses', 'transactions']);
  }

  async expensesByCategory(user: AuthUser, query: DashboardFilterDto) {
    const { range, params } = await this.params(user, query);
    const rows = await this.db.query(`SELECT c.id "categoryId",c.name label,coalesce(sum(e.amount),0) value,count(*)::int transactions FROM expenses e JOIN expense_categories c ON c.id=e.expense_category_id WHERE e.business_id=$1 AND e.branch_id=ANY($2::uuid[]) AND e.status='POSTED' AND e.expense_date >= $3 AND e.expense_date < $4 GROUP BY c.id ORDER BY value DESC`, params);
    return { period: this.support.period(range), currency: 'TZS', items: this.numeric(rows, ['value', 'transactions']) };
  }

  async profitabilityTrend(user: AuthUser, query: DashboardTrendDto) {
    const { range, params } = await this.params(user, query, DashboardPeriod.THIS_MONTH);
    const group = this.group(query.groupBy ?? DashboardGroupBy.DAY);
    const rows = await this.db.query(`WITH buckets AS (SELECT date_trunc('${group.unit}',issued_at AT TIME ZONE $5) bucket,sum(total_amount) revenue FROM receipts WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND issued_at >= $3 AND issued_at < $4 GROUP BY 1), costs AS (SELECT date_trunc('${group.unit}',posting_date AT TIME ZONE $5) bucket,sum(abs(total_cost)) cost FROM inventory_ledger_entries WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND entry_type='SALE_CONSUMPTION' AND posting_date >= $3 AND posting_date < $4 GROUP BY 1), ex AS (SELECT date_trunc('${group.unit}',expense_date AT TIME ZONE $5) bucket,sum(amount) expenses FROM expenses WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND status='POSTED' AND expense_date >= $3 AND expense_date < $4 GROUP BY 1) SELECT to_char(coalesce(b.bucket,c.bucket,e.bucket),'${group.format}') label,coalesce(b.revenue,0) revenue,coalesce(c.cost,0) "costOfSales",coalesce(e.expenses,0) expenses,coalesce(b.revenue,0)-coalesce(c.cost,0)-coalesce(e.expenses,0) profit FROM buckets b FULL JOIN costs c USING(bucket) FULL JOIN ex e USING(bucket) ORDER BY 1`, [...params, range.timezone]);
    return this.chart(rows, range, ['revenue', 'costOfSales', 'expenses', 'profit']);
  }

  async inventoryOverview(user: AuthUser, query: DashboardFilterDto) {
    const scope = await this.scope(user, query);
    const [totals, expiring] = await Promise.all([
      this.db.query(`SELECT coalesce(sum(ib.inventory_value),0) value,count(DISTINCT ib.product_id) FILTER(WHERE ib.available_quantity<=p.minimum_stock)::int "lowStockItems",count(DISTINCT ib.product_id) FILTER(WHERE ib.available_quantity<0)::int "negativeStockItems" FROM inventory_balances ib JOIN products p ON p.id=ib.product_id WHERE ib.business_id=$1 AND ib.branch_id=ANY($2::uuid[])`, [scope.businessId, scope.branchIds]),
      this.db.query(`SELECT count(DISTINCT product_id)::int items FROM inventory_ledger_entries WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND remaining_quantity>0 AND expiry_date BETWEEN current_date AND current_date+30`, [scope.businessId, scope.branchIds]),
    ]);
    return { currency: 'TZS', value: this.support.number(totals[0]?.value), lowStockItems: this.support.number(totals[0]?.lowStockItems), negativeStockItems: this.support.number(totals[0]?.negativeStockItems), expiringWithin30Days: this.support.number(expiring[0]?.items) };
  }

  async branchPerformance(user: AuthUser, query: DashboardFilterDto) {
    const { range, scope, params } = await this.params(user, query);
    const rows = await this.db.query(`SELECT b.id "branchId",b.name,coalesce(sum(r.total_amount),0) revenue,count(r.id)::int transactions FROM branches b LEFT JOIN receipts r ON r.branch_id=b.id AND r.issued_at >= $3 AND r.issued_at < $4 WHERE b.business_id=$1 AND b.id=ANY($2::uuid[]) AND b.deleted_at IS NULL GROUP BY b.id ORDER BY revenue DESC`, params);
    return { period: this.support.period(range), currency: 'TZS', branchCount: scope.branchIds.length, items: this.numeric(rows, ['revenue', 'transactions']) };
  }

  async shiftSummary(user: AuthUser, query: DashboardFilterDto) {
    const { range, params } = await this.params(user, query);
    const rows = await this.db.query(`SELECT status,count(*)::int count,coalesce(sum(total_sales),0) sales,coalesce(sum(total_expenses),0) expenses,coalesce(sum(cash_variance),0) "cashVariance" FROM cashier_shifts WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND opened_at >= $3 AND opened_at < $4 GROUP BY status ORDER BY status`, params);
    return { period: this.support.period(range), currency: 'TZS', items: this.numeric(rows, ['count', 'sales', 'expenses', 'cashVariance']) };
  }

  async attentionItems(user: AuthUser, query: DashboardFilterDto) {
    const scope = await this.scope(user, query);
    const p = [scope.businessId, scope.branchIds];
    const [stock, openShifts, tabs, approvals] = await Promise.all([
      this.db.query(`SELECT p.id "productId",p.name,sum(ib.available_quantity) "availableQuantity",p.minimum_stock "minimumStock" FROM inventory_balances ib JOIN products p ON p.id=ib.product_id WHERE ib.business_id=$1 AND ib.branch_id=ANY($2::uuid[]) GROUP BY p.id HAVING sum(ib.available_quantity)<=p.minimum_stock ORDER BY sum(ib.available_quantity) LIMIT 10`, p),
      this.db.query(`SELECT s.id,s.shift_number "shiftNumber",b.name "branchName",s.opened_at "openedAt" FROM cashier_shifts s JOIN branches b ON b.id=s.branch_id WHERE s.business_id=$1 AND s.branch_id=ANY($2::uuid[]) AND s.status IN('OPEN','CLOSING') ORDER BY s.opened_at LIMIT 10`, p),
      this.db.query(`SELECT id,tab_number "tabNumber",total_amount "totalAmount",balance_due "balanceDue",opened_at "openedAt" FROM sales_tabs WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND status IN('OPEN','PARTIALLY_PAID') ORDER BY opened_at LIMIT 10`, p),
      this.db.query(`SELECT id,document_type "documentType",document_id "documentId",created_at "createdAt" FROM approval_requests WHERE business_id=$1 AND branch_id=ANY($2::uuid[]) AND status='PENDING' ORDER BY created_at LIMIT 10`, p),
    ]);
    return { lowStock: this.numeric(stock, ['availableQuantity', 'minimumStock']), openShifts, openTabs: this.numeric(tabs, ['totalAmount', 'balanceDue']), pendingApprovals: approvals };
  }

  private async params(user: AuthUser, query: DashboardFilterDto, defaultPeriod = DashboardPeriod.THIS_MONTH) {
    const scope = await this.scope(user, query);
    const range = this.support.resolve(query, defaultPeriod);
    return { range, scope, params: [scope.businessId, scope.branchIds, range.from, range.toExclusive] };
  }

  private async scope(user: AuthUser, query: DashboardFilterDto) {
    if (!user.businessId) throw new ForbiddenException('Business context required');
    const rows = await this.db.query(`SELECT b.id FROM branches b WHERE b.business_id=$1 AND b.deleted_at IS NULL AND b.status='ACTIVE' AND ($2::uuid IS NULL OR b.id=$2) AND ($3::boolean=true OR b.id=$4)`, [user.businessId, query.branchId ?? null, user.isBusinessOwner === true, user.branchId]);
    const branchIds = rows.map((row: { id: string }) => row.id);
    if (query.branchId && !branchIds.includes(query.branchId)) throw new ForbiddenException('Branch is outside your permitted scope');
    if (!branchIds.length && query.branchId) throw new ForbiddenException('Branch is unavailable');
    return { businessId: user.businessId, branchIds };
  }

  private numeric(rows: Array<Record<string, unknown>>, keys: string[]) { return rows.map((row) => { const item = { ...row }; for (const key of keys) item[key] = this.support.number(item[key]); return item; }); }
  private chart(rows: Array<Record<string, unknown>>, range: ReturnType<DashboardSupportService['resolve']>, keys: string[]) { return { period: this.support.period(range), currency: 'TZS', labels: rows.map((r) => r.label), datasets: keys.map((key) => ({ key, label: key, data: rows.map((r) => this.support.number(r[key])) })) }; }
  private group(groupBy: DashboardGroupBy) { return ({ HOUR: { unit: 'hour', format: 'YYYY-MM-DD HH24:00' }, DAY: { unit: 'day', format: 'YYYY-MM-DD' }, WEEK: { unit: 'week', format: 'IYYY-"W"IW' }, MONTH: { unit: 'month', format: 'YYYY-MM' }, YEAR: { unit: 'year', format: 'YYYY' } } as const)[groupBy]; }
}
