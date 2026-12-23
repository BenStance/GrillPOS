import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { ReportFilterDto } from './report-filter.dto.js';
@Injectable()
export class ReportsService {
  constructor(private db: DataSource) {}
  scope(branch: string, q: ReportFilterDto) {
    if (q.branchIds?.some((x) => x !== branch))
      throw new ForbiddenException('Report Branch access denied');
    const to = q.dateTo ? new Date(q.dateTo) : new Date();
    const from = q.dateFrom
      ? new Date(q.dateFrom)
      : new Date(to.getTime() - 86400000);
    if (from > to || (to.getTime() - from.getTime()) / 86400000 > 366)
      throw new BadRequestException(
        'Report range must be valid and no longer than 366 days',
      );
    return {
      from,
      to,
      branches: q.branchIds?.length ? q.branchIds : [branch],
      timezone: q.timezone ?? 'Africa/Dar_es_Salaam',
    };
  }
  wrap(q: ReportFilterDto, s: any, data: any) {
    return {
      filters: { branchIds: s.branches, dateFrom: s.from, dateTo: s.to },
      currency: 'TZS',
      timezone: s.timezone,
      generatedAt: new Date().toISOString(),
      data,
    };
  }
  async exists(table: string) {
    return !!(await this.db.query(`SELECT to_regclass($1)present`, [table]))[0]
      .present;
  }
  async salesSummary(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const [r] = await this.db.query(
      `SELECT coalesce(sum(r.subtotal),0)gross_sales,coalesce(sum(r.discount_amount),0)discounts,coalesce(sum(r.taxable_amount),0)net_sales_before_tax,coalesce(sum(r.tax_amount),0)tax_amount,coalesce(sum(r.total_amount),0)total_sales,coalesce(sum(r.amount_paid),0)amount_collected,coalesce(sum(r.change_amount),0)change_given,count(*)::int receipt_count,count(DISTINCT r.sales_tab_id)::int closed_tab_count,coalesce(round(avg(r.total_amount),2),0)average_receipt_value,(SELECT count(*)::int FROM sales_order_lines l JOIN sales_orders o ON o.id=l.sales_order_id JOIN sales_tabs t ON t.id=o.sales_tab_id WHERE t.business_id=$1 AND t.branch_id=ANY($2)AND l.line_status='VOIDED'AND l.updated_at BETWEEN $3 AND $4)voided_line_count,(SELECT count(*)::int FROM order_payments p WHERE p.business_id=$1 AND p.branch_id=ANY($2)AND p.status='REVERSED'AND p.received_at BETWEEN $3 AND $4)payment_reversals FROM receipts r WHERE r.business_id=$1 AND r.branch_id=ANY($2)AND r.issued_at BETWEEN $3 AND $4`,
      [b, s.branches, s.from, s.to],
    );
    return this.wrap(q, s, r);
  }
  async salesPeriod(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const unit =
      ({ HOUR: 'hour', WEEK: 'week', MONTH: 'month' } as any)[
        q.groupBy ?? 'DAY'
      ] ?? 'day';
    const rows = await this.db.query(
      `SELECT date_trunc('${unit}',issued_at AT TIME ZONE $5)period,coalesce(sum(subtotal),0)gross_sales,coalesce(sum(discount_amount),0)discounts,coalesce(sum(tax_amount),0)tax,coalesce(sum(total_amount),0)total_sales,count(*)::int receipt_count,round(avg(total_amount),2)average_receipt_value FROM receipts WHERE business_id=$1 AND branch_id=ANY($2)AND issued_at BETWEEN $3 AND $4 GROUP BY 1 ORDER BY 1`,
      [b, s.branches, s.from, s.to, s.timezone],
    );
    return this.wrap(q, s, rows);
  }
  async salesProduct(
    b: string,
    br: string,
    q: ReportFilterDto,
    category = false,
  ) {
    const s = this.scope(br, q);
    const group = category ? 'c.id,c.name' : 'p.id,p.sku,p.name';
    const select = category
      ? 'c.id category_id,c.name category_name'
      : 'p.id product_id,p.sku,p.name product_name';
    const rows = await this.db.query(
      `SELECT ${select},sum(rl.quantity)quantity_sold,sum(rl.quantity*rl.unit_price)gross_sales,sum(rl.discount_amount)discounts,sum(rl.tax_amount)tax,sum(rl.line_total-rl.tax_amount)net_sales,coalesce(cogs.cost,0)cogs,sum(rl.line_total-rl.tax_amount)-coalesce(cogs.cost,0)gross_profit,CASE WHEN sum(rl.line_total-rl.tax_amount)=0 THEN 0 ELSE round((sum(rl.line_total-rl.tax_amount)-coalesce(cogs.cost,0))*100/sum(rl.line_total-rl.tax_amount),2)END gross_margin_percentage FROM receipt_lines rl JOIN receipts r ON r.id=rl.receipt_id JOIN products p ON p.id=rl.product_id JOIN product_categories c ON c.id=p.category_id LEFT JOIN LATERAL(SELECT sum(abs(le.total_cost))cost FROM inventory_ledger_entries le WHERE le.document_type='SALES_TAB'AND le.document_id=r.sales_tab_id AND le.product_id=rl.product_id)cogs ON true WHERE r.business_id=$1 AND r.branch_id=ANY($2)AND r.issued_at BETWEEN $3 AND $4 GROUP BY ${group},cogs.cost ORDER BY gross_sales DESC LIMIT $5 OFFSET $6`,
      [b, s.branches, s.from, s.to, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
  async salesPayment(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT pm.id,pm.code,pm.name,coalesce(sum(op.amount)FILTER(WHERE op.status='COMPLETED'),0)completed_amount,coalesce(sum(op.amount)FILTER(WHERE op.status='REVERSED'),0)reversed_amount,coalesce(sum(op.amount)FILTER(WHERE op.status='COMPLETED'),0)net_amount,count(*)FILTER(WHERE op.status='COMPLETED')::int transaction_count FROM order_payments op JOIN payment_methods pm ON pm.id=op.payment_method_id WHERE op.business_id=$1 AND op.branch_id=ANY($2)AND op.received_at BETWEEN $3 AND $4 GROUP BY pm.id ORDER BY net_amount DESC`,
      [b, s.branches, s.from, s.to],
    );
    return this.wrap(q, s, rows);
  }
  async salesUser(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT u.id,u.first_name,u.last_name,count(DISTINCT o.id)::int orders_handled,count(DISTINCT t.id)::int tabs_handled,coalesce(sum(DISTINCT t.total_amount),0)sales_value,coalesce(sum(l.discount_amount),0)discounts_applied,count(*)FILTER(WHERE l.line_status='VOIDED')::int voids FROM sales_tabs t LEFT JOIN sales_orders o ON o.sales_tab_id=t.id LEFT JOIN sales_order_lines l ON l.sales_order_id=o.id JOIN users u ON u.id=coalesce(t.waiter_id,o.ordered_by)WHERE t.business_id=$1 AND t.branch_id=ANY($2)AND t.opened_at BETWEEN $3 AND $4 GROUP BY u.id ORDER BY sales_value DESC`,
      [b, s.branches, s.from, s.to],
    );
    return this.wrap(q, s, rows);
  }
  async purchaseSummary(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const [po] = await this.db.query(
      `SELECT count(*)::int purchase_order_count,coalesce(sum(total_amount),0)ordered_value,count(*)FILTER(WHERE status='OPEN')::int open_orders,count(*)FILTER(WHERE status='PARTIALLY_RECEIVED')::int partially_received_orders,count(*)FILTER(WHERE status='RECEIVED')::int received_orders FROM purchase_orders WHERE business_id=$1 AND branch_id=ANY($2)AND order_date BETWEEN $3::date AND $4::date AND status<>'CANCELLED'`,
      [b, s.branches, s.from, s.to],
    );
    const [gr] = await this.db.query(
      `SELECT coalesce(sum(l.line_total),0)posted_goods_receipt_value FROM goods_receipts g JOIN goods_receipt_lines l ON l.goods_receipt_id=g.id WHERE g.business_id=$1 AND g.branch_id=ANY($2)AND g.receipt_date BETWEEN $3 AND $4 AND g.status='POSTED'`,
      [b, s.branches, s.from, s.to],
    );
    return this.wrap(q, s, {
      ...po,
      ...gr,
      postedSupplierInvoiceValue: '0',
      postedPurchaseReturnValue: '0',
      netReceivedPurchaseValue: gr.posted_goods_receipt_value,
    });
  }
  async purchaseSupplier(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT sp.id supplier_id,sp.code,sp.name,count(DISTINCT po.id)::int purchase_order_count,coalesce(sum(DISTINCT po.total_amount),0)ordered_amount,coalesce(sum(grl.line_total),0)received_amount FROM suppliers sp LEFT JOIN purchase_orders po ON po.supplier_id=sp.id AND po.status<>'CANCELLED'AND po.order_date BETWEEN $3::date AND $4::date LEFT JOIN goods_receipts gr ON gr.purchase_order_id=po.id AND gr.status='POSTED' LEFT JOIN goods_receipt_lines grl ON grl.goods_receipt_id=gr.id WHERE sp.business_id=$1 AND(po.branch_id IS NULL OR po.branch_id=ANY($2))GROUP BY sp.id ORDER BY received_amount DESC`,
      [b, s.branches, s.from, s.to],
    );
    return this.wrap(q, s, rows);
  }
  async purchaseProduct(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT p.id,p.sku,p.name,coalesce(sum(pol.base_quantity),0)ordered_quantity,coalesce(sum(grl.base_quantity),0)received_base_quantity,coalesce(avg(grl.unit_cost),0)average_receipt_cost,coalesce(sum(grl.line_total),0)total_received_cost FROM products p LEFT JOIN purchase_order_lines pol ON pol.product_id=p.id LEFT JOIN purchase_orders po ON po.id=pol.purchase_order_id AND po.branch_id=ANY($2)AND po.order_date BETWEEN $3::date AND $4::date LEFT JOIN goods_receipt_lines grl ON grl.product_id=p.id LEFT JOIN goods_receipts gr ON gr.id=grl.goods_receipt_id AND gr.branch_id=ANY($2)AND gr.status='POSTED'AND gr.receipt_date BETWEEN $3 AND $4 WHERE p.business_id=$1 GROUP BY p.id ORDER BY total_received_cost DESC LIMIT $5 OFFSET $6`,
      [b, s.branches, s.from, s.to, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
  async outstanding(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT po.id,po.document_number,s.name supplier,b.name branch,po.order_date,po.expected_date,po.status,sum(l.ordered_quantity)ordered_quantity,sum(l.received_quantity)received_quantity,sum(l.ordered_quantity-l.received_quantity)outstanding_quantity,greatest(0,current_date-po.expected_date)days_overdue FROM purchase_orders po JOIN purchase_order_lines l ON l.purchase_order_id=po.id JOIN suppliers s ON s.id=po.supplier_id JOIN branches b ON b.id=po.branch_id WHERE po.business_id=$1 AND po.branch_id=ANY($2)AND po.status IN('OPEN','PARTIALLY_RECEIVED')GROUP BY po.id,s.name,b.name ORDER BY po.expected_date NULLS LAST LIMIT $3 OFFSET $4`,
      [b, s.branches, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
  async valuation(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT ib.product_id,p.sku,p.name product_name,ib.branch_id,br.name branch_name,ib.stock_location_id,sl.name stock_location,ib.quantity_on_hand,ib.reserved_quantity,ib.available_quantity,ib.average_unit_cost,ib.inventory_value FROM inventory_balances ib JOIN products p ON p.id=ib.product_id JOIN branches br ON br.id=ib.branch_id JOIN stock_locations sl ON sl.id=ib.stock_location_id WHERE ib.business_id=$1 AND ib.branch_id=ANY($2)ORDER BY p.name,sl.name LIMIT $3 OFFSET $4`,
      [b, s.branches, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
  async movements(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT le.posting_date,le.product_id,p.sku,p.name product_name,le.stock_location_id,sl.name stock_location,le.entry_type,le.document_number,le.quantity,le.unit_cost,le.total_cost,le.created_by FROM inventory_ledger_entries le JOIN products p ON p.id=le.product_id JOIN stock_locations sl ON sl.id=le.stock_location_id WHERE le.business_id=$1 AND le.branch_id=ANY($2)AND le.posting_date BETWEEN $3 AND $4 ORDER BY le.posting_date DESC LIMIT $5 OFFSET $6`,
      [b, s.branches, s.from, s.to, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
  async lowStock(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT ib.*,p.sku,p.name,coalesce(pb.minimum_stock,p.minimum_stock,0)effective_minimum_stock FROM inventory_balances ib JOIN products p ON p.id=ib.product_id LEFT JOIN product_branches pb ON pb.product_id=p.id AND pb.branch_id=ib.branch_id WHERE ib.business_id=$1 AND ib.branch_id=ANY($2)AND ib.available_quantity<=coalesce(pb.minimum_stock,p.minimum_stock,0)ORDER BY ib.available_quantity LIMIT $3 OFFSET $4`,
      [b, s.branches, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
  async optionalRows(table: string, b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    if (!(await this.exists(table))) return this.wrap(q, s, []);
    const rows = await this.db.query(
      `SELECT * FROM ${table} WHERE business_id=$1 AND branch_id=ANY($2)AND status='POSTED' LIMIT $3 OFFSET $4`,
      [b, s.branches, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
  async consistency(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT coalesce(ib.product_id,le.product_id)product_id,coalesce(ib.stock_location_id,le.stock_location_id)stock_location_id,coalesce(ib.quantity_on_hand,0)balance_quantity,coalesce(le.ledger_quantity,0)ledger_quantity,coalesce(ib.quantity_on_hand,0)-coalesce(le.ledger_quantity,0)difference FROM inventory_balances ib FULL JOIN(SELECT business_id,branch_id,stock_location_id,product_id,sum(quantity)ledger_quantity FROM inventory_ledger_entries WHERE business_id=$1 AND branch_id=ANY($2)GROUP BY business_id,branch_id,stock_location_id,product_id)le ON le.business_id=ib.business_id AND le.stock_location_id=ib.stock_location_id AND le.product_id=ib.product_id WHERE coalesce(ib.business_id,le.business_id)=$1 AND coalesce(ib.branch_id,le.branch_id)=ANY($2)AND coalesce(ib.quantity_on_hand,0)<>coalesce(le.ledger_quantity,0)`,
      [b, s.branches],
    );
    return this.wrap(q, s, {
      consistent: rows.length === 0,
      differences: rows,
    });
  }
  async expenseSummary(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const [r] = await this.db.query(
      `SELECT coalesce(sum(e.amount)FILTER(WHERE e.status='POSTED'),0)total_expenses,count(*)FILTER(WHERE e.status='POSTED')::int expense_count,coalesce(sum(e.amount)FILTER(WHERE e.status='POSTED'AND pm.is_cash),0)cash_expenses,coalesce(sum(e.amount)FILTER(WHERE e.status='POSTED'AND NOT pm.is_cash),0)non_cash_expenses,coalesce(avg(e.amount)FILTER(WHERE e.status='POSTED'),0)average_expense,count(*)FILTER(WHERE e.status='CANCELLED')::int cancelled_expense_count FROM expenses e JOIN payment_methods pm ON pm.id=e.payment_method_id WHERE e.business_id=$1 AND e.branch_id=ANY($2)AND e.expense_date BETWEEN $3 AND $4`,
      [b, s.branches, s.from, s.to],
    );
    return this.wrap(q, s, r);
  }
  async expensesGrouped(
    b: string,
    br: string,
    q: ReportFilterDto,
    byBranch = false,
  ) {
    const s = this.scope(br, q);
    const group = byBranch ? 'br.id,br.name' : 'ec.id,ec.name';
    const select = byBranch
      ? 'br.id branch_id,br.name branch_name'
      : 'ec.id category_id,ec.name category_name';
    const rows = await this.db.query(
      `SELECT ${select},count(*)::int expense_count,sum(e.amount)total_amount,round(sum(e.amount)*100/nullif(sum(sum(e.amount))OVER(),0),2)percentage FROM expenses e JOIN expense_categories ec ON ec.id=e.expense_category_id JOIN branches br ON br.id=e.branch_id WHERE e.business_id=$1 AND e.branch_id=ANY($2)AND e.status='POSTED'AND e.expense_date BETWEEN $3 AND $4 GROUP BY ${group} ORDER BY total_amount DESC`,
      [b, s.branches, s.from, s.to],
    );
    return this.wrap(q, s, rows);
  }
  async expenseDetails(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT e.*,ec.name category_name,pm.name payment_method FROM expenses e JOIN expense_categories ec ON ec.id=e.expense_category_id JOIN payment_methods pm ON pm.id=e.payment_method_id WHERE e.business_id=$1 AND e.branch_id=ANY($2)AND e.status='POSTED'AND e.expense_date BETWEEN $3 AND $4 ORDER BY e.expense_date DESC LIMIT $5 OFFSET $6`,
      [b, s.branches, s.from, s.to, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
  async shiftSummary(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT cs.*,br.name branch_name,u.first_name,u.last_name FROM cashier_shifts cs JOIN branches br ON br.id=cs.branch_id JOIN users u ON u.id=cs.user_id WHERE cs.business_id=$1 AND cs.branch_id=ANY($2)AND cs.opened_at BETWEEN $3 AND $4 ORDER BY cs.opened_at DESC LIMIT $5 OFFSET $6`,
      [b, s.branches, s.from, s.to, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
  async shiftPayments(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT cs.id shift_id,cs.shift_number,pm.id payment_method_id,pm.name,s.expected_amount,s.counted_amount,s.variance_amount,count(op.id)FILTER(WHERE op.status='COMPLETED')::int completed_count,count(op.id)FILTER(WHERE op.status='REVERSED')::int reversed_count FROM shift_payment_summaries s JOIN cashier_shifts cs ON cs.id=s.cashier_shift_id JOIN payment_methods pm ON pm.id=s.payment_method_id LEFT JOIN order_payments op ON op.cashier_shift_id=cs.id AND op.payment_method_id=pm.id WHERE cs.business_id=$1 AND cs.branch_id=ANY($2)AND cs.opened_at BETWEEN $3 AND $4 GROUP BY cs.id,pm.id,s.id ORDER BY cs.opened_at DESC`,
      [b, s.branches, s.from, s.to],
    );
    return this.wrap(q, s, rows);
  }
  async cashMovements(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT cs.shift_number,cm.*,u.first_name,u.last_name FROM cash_movements cm JOIN cashier_shifts cs ON cs.id=cm.cashier_shift_id JOIN users u ON u.id=cm.created_by WHERE cm.business_id=$1 AND cm.branch_id=ANY($2)AND cm.created_at BETWEEN $3 AND $4 ORDER BY cm.created_at DESC LIMIT $5 OFFSET $6`,
      [b, s.branches, s.from, s.to, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
  async profitability(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const [sales] = await this.db.query(
      `SELECT coalesce(sum(total_amount),0)gross_sales,coalesce(sum(discount_amount),0)discounts,coalesce(sum(total_amount-tax_amount),0)net_sales_before_tax,coalesce(sum(tax_amount),0)tax FROM receipts WHERE business_id=$1 AND branch_id=ANY($2)AND issued_at BETWEEN $3 AND $4`,
      [b, s.branches, s.from, s.to],
    );
    const [cost] = await this.db.query(
      `SELECT coalesce(sum(abs(total_cost)),0)cogs FROM inventory_ledger_entries WHERE business_id=$1 AND branch_id=ANY($2)AND entry_type='SALE_CONSUMPTION'AND posting_date BETWEEN $3 AND $4`,
      [b, s.branches, s.from, s.to],
    );
    const [expense] = await this.db.query(
      `SELECT coalesce(sum(amount),0)expenses FROM expenses WHERE business_id=$1 AND branch_id=ANY($2)AND status='POSTED'AND expense_date BETWEEN $3 AND $4`,
      [b, s.branches, s.from, s.to],
    );
    const [calc] = await this.db.query(
      `SELECT $1::numeric-$2::numeric gross_profit,CASE WHEN $1::numeric=0 THEN 0 ELSE round(($1::numeric-$2::numeric)*100/$1::numeric,2)END gross_margin_percentage,$1::numeric-$2::numeric-$3::numeric operational_result`,
      [sales.net_sales_before_tax, cost.cogs, expense.expenses],
    );
    return this.wrap(q, s, {
      ...sales,
      costOfGoodsSold: cost.cogs,
      grossProfit: calc.gross_profit,
      grossMarginPercentage: calc.gross_margin_percentage,
      postedExpenses: expense.expenses,
      basicOperationalResult: calc.operational_result,
      label: 'Basic Operational Result — not a formal accounting profit',
    });
  }
  async recipeCosts(b: string, br: string, q: ReportFilterDto) {
    const s = this.scope(br, q);
    const rows = await this.db.query(
      `SELECT r.id recipe_id,r.code recipe_code,r.name recipe_name,r.version,
              mi.display_name menu_item,r.output_quantity,u.name output_unit,u.symbol output_unit_symbol,
              c.ingredient_cost,c.ingredient_count,c.missing_cost_count,
              CASE WHEN r.output_quantity=0 THEN NULL ELSE round(c.ingredient_cost/r.output_quantity,2) END cost_per_output,
              pp.selling_price,pp.tax_inclusive,
              CASE WHEN pp.selling_price IS NULL OR r.output_quantity=0 OR c.missing_cost_count>0 THEN NULL
                   ELSE round(pp.selling_price-c.ingredient_cost/r.output_quantity,2) END estimated_gross_profit,
              CASE WHEN pp.selling_price IS NULL OR pp.selling_price=0 OR r.output_quantity=0 OR c.missing_cost_count>0 THEN NULL
                   ELSE round((pp.selling_price-c.ingredient_cost/r.output_quantity)*100/pp.selling_price,2) END estimated_margin_percentage
       FROM recipes r
       JOIN menu_items mi ON mi.id=r.menu_item_id AND mi.deleted_at IS NULL
       JOIN products output_product ON output_product.id=mi.product_id
       JOIN units_of_measure u ON u.id=output_product.base_unit_id
       JOIN LATERAL(
         SELECT round(sum(ri.base_quantity*(1+ri.wastage_percentage/100)*coalesce(ib.average_unit_cost,p.standard_cost,0)),2) ingredient_cost,
                count(*)::int ingredient_count,
                count(*) FILTER(WHERE ib.average_unit_cost IS NULL AND p.standard_cost IS NULL)::int missing_cost_count
         FROM recipe_ingredients ri
         JOIN products p ON p.id=ri.product_id
         LEFT JOIN LATERAL(
           SELECT average_unit_cost FROM inventory_balances b2
           WHERE b2.business_id=$1 AND b2.branch_id=ANY($2) AND b2.product_id=ri.product_id
           ORDER BY b2.updated_at DESC LIMIT 1
         )ib ON true WHERE ri.recipe_id=r.id
       )c ON true
       LEFT JOIN LATERAL(
         SELECT selling_price,tax_inclusive FROM product_prices
         WHERE business_id=$1 AND product_id=mi.product_id AND is_active
           AND (branch_id=ANY($2) OR branch_id IS NULL)
           AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>now())
         ORDER BY branch_id NULLS LAST,updated_at DESC LIMIT 1
       )pp ON true
       WHERE r.business_id=$1 AND r.is_active=true
       ORDER BY mi.display_name LIMIT $3 OFFSET $4`,
      [b, s.branches, q.pageSize, (q.page - 1) * q.pageSize],
    );
    return this.wrap(q, s, rows);
  }
}
