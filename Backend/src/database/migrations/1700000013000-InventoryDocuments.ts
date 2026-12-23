import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InventoryDocuments1700000013000 implements MigrationInterface {
  name = 'InventoryDocuments1700000013000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TYPE stock_transfer_status AS ENUM ('DRAFT','DISPATCHED','RECEIVED','CANCELLED');
      CREATE TYPE stock_count_status AS ENUM ('DRAFT','POSTED','CANCELLED');
      CREATE TYPE stock_requisition_status AS ENUM ('DRAFT','SUBMITTED','FULFILLED','CANCELLED');
      ALTER TABLE stock_adjustments ADD COLUMN IF NOT EXISTS document_date timestamptz NOT NULL DEFAULT now();
      ALTER TABLE stock_adjustments ADD COLUMN IF NOT EXISTS notes text;
      ALTER TABLE stock_adjustments ADD COLUMN IF NOT EXISTS cancelled_by uuid REFERENCES users(id);
      ALTER TABLE stock_adjustments ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
      CREATE TABLE stock_transfers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL REFERENCES businesses(id),source_branch_id uuid NOT NULL REFERENCES branches(id),destination_branch_id uuid NOT NULL REFERENCES branches(id),source_location_id uuid NOT NULL REFERENCES stock_locations(id),destination_location_id uuid NOT NULL REFERENCES stock_locations(id),document_number varchar(50) NOT NULL,transfer_date timestamptz NOT NULL DEFAULT now(),status stock_transfer_status NOT NULL DEFAULT 'DRAFT',notes text,created_by uuid NOT NULL REFERENCES users(id),dispatched_by uuid REFERENCES users(id),dispatched_at timestamptz,received_by uuid REFERENCES users(id),received_at timestamptz,cancelled_by uuid REFERENCES users(id),cancelled_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(business_id,document_number),CHECK(source_location_id<>destination_location_id));
      CREATE TABLE stock_transfer_lines(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),stock_transfer_id uuid NOT NULL REFERENCES stock_transfers(id) ON DELETE CASCADE,product_id uuid NOT NULL REFERENCES products(id),unit_id uuid NOT NULL REFERENCES units_of_measure(id),quantity numeric(18,4) NOT NULL CHECK(quantity>0),base_quantity numeric(18,4) NOT NULL CHECK(base_quantity>0),unit_cost numeric(18,2) NOT NULL DEFAULT 0,UNIQUE(stock_transfer_id,product_id,unit_id));
      CREATE INDEX idx_stock_transfers_scope ON stock_transfers(business_id,source_branch_id,status,transfer_date DESC);
      CREATE TABLE stock_counts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL REFERENCES businesses(id),branch_id uuid NOT NULL REFERENCES branches(id),stock_location_id uuid NOT NULL REFERENCES stock_locations(id),document_number varchar(50) NOT NULL,count_date timestamptz NOT NULL DEFAULT now(),cutoff_at timestamptz NOT NULL DEFAULT now(),status stock_count_status NOT NULL DEFAULT 'DRAFT',notes text,created_by uuid NOT NULL REFERENCES users(id),posted_by uuid REFERENCES users(id),posted_at timestamptz,cancelled_by uuid REFERENCES users(id),cancelled_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(business_id,document_number));
      CREATE TABLE stock_count_lines(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),stock_count_id uuid NOT NULL REFERENCES stock_counts(id) ON DELETE CASCADE,product_id uuid NOT NULL REFERENCES products(id),unit_id uuid NOT NULL REFERENCES units_of_measure(id),expected_quantity numeric(18,4) NOT NULL,counted_quantity numeric(18,4),notes text,counted_by uuid REFERENCES users(id),counted_at timestamptz,UNIQUE(stock_count_id,product_id));
      CREATE INDEX idx_stock_counts_scope ON stock_counts(business_id,branch_id,status,count_date DESC);
      CREATE TABLE stock_requisitions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL REFERENCES businesses(id),requesting_branch_id uuid NOT NULL REFERENCES branches(id),requesting_location_id uuid NOT NULL REFERENCES stock_locations(id),supplying_branch_id uuid NOT NULL REFERENCES branches(id),supplying_location_id uuid NOT NULL REFERENCES stock_locations(id),document_number varchar(50) NOT NULL,required_date date,reason text NOT NULL,notes text,status stock_requisition_status NOT NULL DEFAULT 'DRAFT',linked_transfer_id uuid REFERENCES stock_transfers(id),created_by uuid NOT NULL REFERENCES users(id),submitted_at timestamptz,fulfilled_by uuid REFERENCES users(id),fulfilled_at timestamptz,cancelled_by uuid REFERENCES users(id),cancelled_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(business_id,document_number),CHECK(requesting_location_id<>supplying_location_id));
      CREATE TABLE stock_requisition_lines(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),stock_requisition_id uuid NOT NULL REFERENCES stock_requisitions(id) ON DELETE CASCADE,product_id uuid NOT NULL REFERENCES products(id),unit_id uuid NOT NULL REFERENCES units_of_measure(id),requested_quantity numeric(18,4) NOT NULL CHECK(requested_quantity>0),approved_quantity numeric(18,4) NOT NULL DEFAULT 0,fulfilled_quantity numeric(18,4) NOT NULL DEFAULT 0,UNIQUE(stock_requisition_id,product_id,unit_id));
      CREATE INDEX idx_stock_requisitions_scope ON stock_requisitions(business_id,requesting_branch_id,status,created_at DESC);
    `);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `DROP TABLE IF EXISTS stock_requisition_lines,stock_requisitions,stock_count_lines,stock_counts,stock_transfer_lines,stock_transfers CASCADE; ALTER TABLE stock_adjustments DROP COLUMN IF EXISTS document_date,DROP COLUMN IF EXISTS notes,DROP COLUMN IF EXISTS cancelled_by,DROP COLUMN IF EXISTS cancelled_at; DROP TYPE IF EXISTS stock_requisition_status,stock_count_status,stock_transfer_status;`,
    );
  }
}
