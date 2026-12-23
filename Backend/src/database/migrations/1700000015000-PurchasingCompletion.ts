import type { MigrationInterface, QueryRunner } from 'typeorm';

export class PurchasingCompletion1700000015000 implements MigrationInterface {
  name = 'PurchasingCompletion1700000015000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE supplier_invoices ADD COLUMN IF NOT EXISTS purchase_order_id uuid REFERENCES purchase_orders(id);
      ALTER TABLE supplier_invoices ADD COLUMN IF NOT EXISTS goods_receipt_id uuid REFERENCES goods_receipts(id);
      CREATE TABLE supplier_invoice_lines(
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),supplier_invoice_id uuid NOT NULL REFERENCES supplier_invoices(id) ON DELETE CASCADE,
        goods_receipt_line_id uuid REFERENCES goods_receipt_lines(id),product_id uuid NOT NULL REFERENCES products(id),description varchar(255) NOT NULL,
        quantity numeric(18,4) NOT NULL CHECK(quantity>0),unit_id uuid NOT NULL REFERENCES units_of_measure(id),unit_cost numeric(18,2) NOT NULL CHECK(unit_cost>=0),
        tax_rate numeric(7,4) NOT NULL DEFAULT 0,tax_amount numeric(18,2) NOT NULL DEFAULT 0,line_total numeric(18,2) NOT NULL CHECK(line_total>=0),created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE purchase_returns(
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL REFERENCES businesses(id),branch_id uuid NOT NULL REFERENCES branches(id),
        supplier_id uuid NOT NULL REFERENCES suppliers(id),goods_receipt_id uuid NOT NULL REFERENCES goods_receipts(id),stock_location_id uuid NOT NULL REFERENCES stock_locations(id),
        document_number varchar(50) NOT NULL,return_date date NOT NULL,reason text NOT NULL,notes text,status posting_status NOT NULL DEFAULT 'DRAFT',
        subtotal numeric(18,2) NOT NULL DEFAULT 0,tax_amount numeric(18,2) NOT NULL DEFAULT 0,total_amount numeric(18,2) NOT NULL DEFAULT 0,
        created_by uuid NOT NULL REFERENCES users(id),posted_by uuid REFERENCES users(id),posted_at timestamptz,cancelled_by uuid REFERENCES users(id),cancelled_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(business_id,document_number)
      );
      CREATE TABLE purchase_return_lines(
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),purchase_return_id uuid NOT NULL REFERENCES purchase_returns(id) ON DELETE CASCADE,
        goods_receipt_line_id uuid NOT NULL REFERENCES goods_receipt_lines(id),product_id uuid NOT NULL REFERENCES products(id),unit_id uuid NOT NULL REFERENCES units_of_measure(id),
        return_quantity numeric(18,4) NOT NULL CHECK(return_quantity>0),base_quantity numeric(18,4) NOT NULL CHECK(base_quantity>0),unit_cost numeric(18,2) NOT NULL,
        tax_rate numeric(7,4) NOT NULL DEFAULT 0,tax_amount numeric(18,2) NOT NULL DEFAULT 0,line_total numeric(18,2) NOT NULL DEFAULT 0,created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(purchase_return_id,goods_receipt_line_id)
      );
      CREATE INDEX idx_purchase_returns_scope ON purchase_returns(business_id,branch_id,status,return_date DESC);
    `);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS purchase_return_lines,purchase_returns,supplier_invoice_lines CASCADE; ALTER TABLE supplier_invoices DROP COLUMN IF EXISTS purchase_order_id,DROP COLUMN IF EXISTS goods_receipt_id;`);
  }
}
