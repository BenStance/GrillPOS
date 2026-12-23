import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class AdvancedReportingService {
  constructor(private db: DataSource) {}

  dashboard(b: string, f?: string, t?: string, br?: string | null) {
    return this.db
      .query(
        `SELECT coalesce(sum(o.total_amount),0)::numeric sales,count(o.id)::int orders,coalesce(sum(o.total_amount-o.amount_paid),0)::numeric outstanding FROM sales_tabs o WHERE o.business_id=$1 AND ($2::date IS NULL OR o.created_at::date>=$2) AND ($3::date IS NULL OR o.created_at::date<=$3) AND ($4::uuid IS NULL OR o.branch_id=$4)`,
        [b, f ?? null, t ?? null, br ?? null],
      )
      .then((r) => r[0]);
  }

  sales(b: string, f?: string, t?: string, br?: string | null) {
    return this.db.query(
      `SELECT branch_id,created_at::date day,count(*)::int orders,sum(total_amount)::numeric sales FROM sales_tabs WHERE business_id=$1 AND status NOT IN ('CANCELLED') AND ($2::date IS NULL OR created_at::date>=$2) AND ($3::date IS NULL OR created_at::date<=$3) AND ($4::uuid IS NULL OR branch_id=$4) GROUP BY branch_id,day ORDER BY day`,
      [b, f ?? null, t ?? null, br ?? null],
    );
  }

  branchComparison(b: string, f?: string, t?: string) {
    return this.db.query(
      `SELECT br.id branch_id,br.name branch_name,
              coalesce(s.receipt_count,0)::int receipt_count,
              coalesce(s.net_sales_before_tax,0)::numeric net_sales_before_tax,
              coalesce(c.cogs,0)::numeric cost_of_goods_sold,
              coalesce(e.expenses,0)::numeric expenses,
              (coalesce(s.net_sales_before_tax,0)-coalesce(c.cogs,0))::numeric gross_profit,
              (coalesce(s.net_sales_before_tax,0)-coalesce(c.cogs,0)-coalesce(e.expenses,0))::numeric operational_result
       FROM branches br
       LEFT JOIN LATERAL(
         SELECT count(*)::int receipt_count,sum(r.total_amount-r.tax_amount)::numeric net_sales_before_tax
         FROM receipts r WHERE r.business_id=$1 AND r.branch_id=br.id
           AND($2::date IS NULL OR r.issued_at::date>=$2)
           AND($3::date IS NULL OR r.issued_at::date<=$3)
       )s ON true
       LEFT JOIN LATERAL(
         SELECT sum(abs(total_cost))cogs FROM inventory_ledger_entries le
         WHERE le.business_id=$1 AND le.branch_id=br.id AND le.entry_type='SALE_CONSUMPTION'
           AND($2::date IS NULL OR le.posting_date::date>=$2)
           AND($3::date IS NULL OR le.posting_date::date<=$3)
       )c ON true
       LEFT JOIN LATERAL(
         SELECT sum(amount)expenses FROM expenses ex
         WHERE ex.business_id=$1 AND ex.branch_id=br.id AND ex.status='POSTED'
           AND($2::date IS NULL OR ex.expense_date::date>=$2)
           AND($3::date IS NULL OR ex.expense_date::date<=$3)
       )e ON true
       WHERE br.business_id=$1 AND br.status='ACTIVE' AND br.deleted_at IS NULL
       ORDER BY net_sales_before_tax DESC`,
      [b, f ?? null, t ?? null],
    );
  }

  inventory(b: string, br?: string | null) {
    return this.db.query(
      `SELECT ib.stock_location_id,sl.name stock_location,count(*)::int products,sum(ib.quantity_on_hand)::numeric quantity FROM inventory_balances ib JOIN stock_locations sl ON sl.id=ib.stock_location_id WHERE ib.business_id=$1 AND ($2::uuid IS NULL OR ib.branch_id=$2) GROUP BY ib.stock_location_id,sl.name`,
      [b, br ?? null],
    );
  }

  waste(b: string, br?: string | null, f?: string, t?: string) {
    return this.db.query(
      `SELECT c.id,c.document_number,c.transaction_date,c.consumption_type,c.status,c.approval_status,c.total_quantity,c.total_cost,br.name branch_name,sl.name stock_location,r.name reason_name,u.first_name,u.last_name FROM controlled_consumptions c JOIN branches br ON br.id=c.branch_id JOIN stock_locations sl ON sl.id=c.stock_location_id JOIN controlled_consumption_reasons r ON r.id=c.reason_id JOIN users u ON u.id=c.created_by WHERE c.business_id=$1 AND($2::uuid IS NULL OR c.branch_id=$2)AND($3::date IS NULL OR c.transaction_date::date>=$3)AND($4::date IS NULL OR c.transaction_date::date<=$4)ORDER BY c.transaction_date DESC LIMIT 200`,
      [b, br ?? null, f ?? null, t ?? null],
    );
  }
}
