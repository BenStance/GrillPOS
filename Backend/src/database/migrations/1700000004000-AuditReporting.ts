import type { MigrationInterface, QueryRunner } from 'typeorm';
export class AuditReporting1700000004000 implements MigrationInterface {
  name = 'AuditReporting1700000004000';
  async up(q: QueryRunner) {
    await q.query(`
      CREATE TYPE audit_event_category AS ENUM('SECURITY','MASTER_DATA','TRANSACTION','CONFIGURATION','SYSTEM');
      CREATE TYPE audit_outcome AS ENUM('SUCCESS','FAILURE','DENIED');
      CREATE TYPE audit_severity AS ENUM('INFO','WARNING','CRITICAL');
      ALTER TABLE audit_logs ADD COLUMN module varchar(100) NOT NULL DEFAULT 'LEGACY', ADD COLUMN entity_reference varchar(150), ADD COLUMN event_category audit_event_category NOT NULL DEFAULT 'SYSTEM', ADD COLUMN outcome audit_outcome NOT NULL DEFAULT 'SUCCESS', ADD COLUMN severity audit_severity NOT NULL DEFAULT 'INFO', ADD COLUMN metadata jsonb, ADD COLUMN reason text, ADD COLUMN request_id uuid, ADD COLUMN correlation_id uuid;
      CREATE INDEX idx_audit_business_created ON audit_logs(business_id,created_at DESC);
      CREATE INDEX idx_audit_branch_created ON audit_logs(business_id,branch_id,created_at DESC);
      CREATE INDEX idx_audit_user_created ON audit_logs(business_id,user_id,created_at DESC);
      CREATE INDEX idx_audit_action_created ON audit_logs(business_id,action,created_at DESC);
      CREATE INDEX idx_audit_entity_history ON audit_logs(entity_type,entity_id,created_at DESC);
      CREATE INDEX idx_audit_request ON audit_logs(request_id) WHERE request_id IS NOT NULL;
      CREATE INDEX idx_audit_correlation ON audit_logs(correlation_id) WHERE correlation_id IS NOT NULL;
      CREATE INDEX idx_audit_outcome_severity ON audit_logs(outcome,severity,created_at DESC);
      CREATE FUNCTION prevent_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit_logs are append-only'; END $$;
      CREATE TRIGGER trg_audit_append_only BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();
      CREATE INDEX idx_receipt_lines_product ON receipt_lines(receipt_id,product_id);
      CREATE INDEX idx_report_payments ON order_payments(business_id,branch_id,received_at,status);
      CREATE INDEX idx_report_closed_tabs ON sales_tabs(business_id,branch_id,closed_at,status);
      CREATE INDEX idx_report_sales_lines_product ON sales_order_lines(product_id);
      CREATE INDEX idx_report_po_date ON purchase_orders(business_id,branch_id,order_date,status);
      CREATE INDEX idx_report_gr_date ON goods_receipts(business_id,branch_id,receipt_date,status);
      CREATE INDEX idx_report_balances_scope ON inventory_balances(business_id,branch_id,stock_location_id);
      CREATE INDEX idx_report_balances_product ON inventory_balances(product_id);
      CREATE INDEX idx_report_ledger_product_date ON inventory_ledger_entries(product_id,stock_location_id,posting_date);
      CREATE INDEX idx_report_ledger_document ON inventory_ledger_entries(document_type,document_id);
      CREATE INDEX idx_report_expenses ON expenses(business_id,branch_id,expense_date,status);
      CREATE INDEX idx_report_shifts ON cashier_shifts(business_id,branch_id,opened_at);
    `);
  }
  async down(q: QueryRunner) {
    await q.query(
      `DROP TRIGGER trg_audit_append_only ON audit_logs; DROP FUNCTION prevent_audit_mutation(); DROP INDEX idx_report_shifts,idx_report_expenses,idx_report_ledger_document,idx_report_ledger_product_date,idx_report_balances_product,idx_report_balances_scope,idx_report_gr_date,idx_report_po_date,idx_report_sales_lines_product,idx_report_closed_tabs,idx_report_payments,idx_receipt_lines_product,idx_audit_outcome_severity,idx_audit_correlation,idx_audit_request,idx_audit_entity_history,idx_audit_action_created,idx_audit_user_created,idx_audit_branch_created,idx_audit_business_created; ALTER TABLE audit_logs DROP COLUMN correlation_id,DROP COLUMN request_id,DROP COLUMN reason,DROP COLUMN metadata,DROP COLUMN severity,DROP COLUMN outcome,DROP COLUMN event_category,DROP COLUMN entity_reference,DROP COLUMN module; DROP TYPE audit_severity,audit_outcome,audit_event_category;`,
    );
  }
}
