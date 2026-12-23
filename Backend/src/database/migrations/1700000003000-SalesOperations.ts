import type { MigrationInterface, QueryRunner } from 'typeorm';

export class SalesOperations1700000003000 implements MigrationInterface {
  name = 'SalesOperations1700000003000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TYPE inventory_entry_type RENAME VALUE 'FUTURE_SALE' TO 'SALE_CONSUMPTION';
      ALTER TYPE inventory_entry_type RENAME VALUE 'FUTURE_SALE_REVERSAL' TO 'SALE_CONSUMPTION_REVERSAL';
      CREATE TYPE service_table_status AS ENUM ('ACTIVE','OUT_OF_SERVICE','INACTIVE');
      CREATE TYPE sales_tab_type AS ENUM ('DINE_IN','TAKEAWAY');
      CREATE TYPE sales_tab_status AS ENUM ('OPEN','PARTIALLY_PAID','PAID','CLOSED','CANCELLED');
      CREATE TYPE sales_order_status AS ENUM ('DRAFT','CONFIRMED','SENT','IN_PREPARATION','READY','SERVED','VOIDED','CANCELLED');
      CREATE TYPE sales_line_status AS ENUM ('DRAFT','CONFIRMED','SENT','PREPARING','READY','SERVED','VOIDED','CANCELLED');
      CREATE TYPE reservation_status AS ENUM ('ACTIVE','CONSUMED','RELEASED');
      CREATE TYPE sales_discount_type AS ENUM ('PERCENTAGE','FIXED_AMOUNT');
      CREATE TYPE cashier_shift_status AS ENUM ('OPEN','CLOSING','CLOSED');
      CREATE TYPE cash_movement_type AS ENUM ('CASH_IN','CASH_OUT','CASH_DROP');
      CREATE TYPE payment_status AS ENUM ('COMPLETED','REVERSED');
      CREATE TYPE receipt_type AS ENUM ('SALE');
      CREATE TYPE ticket_status AS ENUM ('PENDING','ACCEPTED','PREPARING','READY','COMPLETED','CANCELLED');
      CREATE TYPE ticket_line_status AS ENUM ('PENDING','PREPARING','READY','COMPLETED','CANCELLED');
      CREATE TYPE ticket_priority AS ENUM ('NORMAL','HIGH');

      CREATE TABLE payment_methods (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid REFERENCES businesses(id), code varchar(40) NOT NULL,
        name varchar(100) NOT NULL, requires_reference boolean NOT NULL DEFAULT false, is_cash boolean NOT NULL DEFAULT false,
        is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_payment_method_scope ON payment_methods(COALESCE(business_id,'00000000-0000-0000-0000-000000000000'),code);

      CREATE TABLE service_tables (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), branch_id uuid NOT NULL REFERENCES branches(id), code varchar(30) NOT NULL,
        name varchar(100) NOT NULL, section varchar(100), capacity integer CHECK(capacity IS NULL OR capacity > 0), display_order integer NOT NULL DEFAULT 0,
        operational_status service_table_status NOT NULL DEFAULT 'ACTIVE', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz,
        UNIQUE(business_id,branch_id,code)
      );
      CREATE INDEX idx_service_tables_status ON service_tables(business_id,branch_id,operational_status);

      CREATE TABLE cashier_shifts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), branch_id uuid NOT NULL REFERENCES branches(id), user_id uuid NOT NULL REFERENCES users(id),
        shift_number varchar(50) NOT NULL, status cashier_shift_status NOT NULL DEFAULT 'OPEN', opened_at timestamptz NOT NULL DEFAULT now(), closed_at timestamptz,
        opening_float numeric(18,2) NOT NULL CHECK(opening_float >= 0), expected_cash numeric(18,2) NOT NULL DEFAULT 0, counted_cash numeric(18,2), cash_variance numeric(18,2),
        total_sales numeric(18,2) NOT NULL DEFAULT 0, total_expenses numeric(18,2) NOT NULL DEFAULT 0, total_cash_drops numeric(18,2) NOT NULL DEFAULT 0,
        opened_by uuid NOT NULL REFERENCES users(id), closed_by uuid REFERENCES users(id), closing_notes text, version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,shift_number)
      );
      CREATE UNIQUE INDEX uq_open_shift_user_branch ON cashier_shifts(business_id,branch_id,user_id) WHERE status IN ('OPEN','CLOSING');
      CREATE INDEX idx_shifts_status ON cashier_shifts(business_id,branch_id,status); CREATE INDEX idx_shifts_user_status ON cashier_shifts(user_id,status); CREATE INDEX idx_shifts_opened ON cashier_shifts(opened_at);
      CREATE TABLE cash_movements (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), branch_id uuid NOT NULL REFERENCES branches(id), cashier_shift_id uuid NOT NULL REFERENCES cashier_shifts(id),
        movement_type cash_movement_type NOT NULL, amount numeric(18,2) NOT NULL CHECK(amount > 0), reason varchar(255) NOT NULL, reference_type varchar(50), reference_id uuid,
        created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_cash_movements_shift ON cash_movements(cashier_shift_id,created_at);

      CREATE TABLE sales_tabs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), branch_id uuid NOT NULL REFERENCES branches(id), service_table_id uuid REFERENCES service_tables(id),
        customer_group_id uuid NOT NULL REFERENCES customer_groups(id), tab_number varchar(50) NOT NULL, tab_name varchar(150), tab_type sales_tab_type NOT NULL,
        status sales_tab_status NOT NULL DEFAULT 'OPEN', waiter_id uuid REFERENCES users(id), opened_by uuid NOT NULL REFERENCES users(id), opened_at timestamptz NOT NULL DEFAULT now(),
        closed_by uuid REFERENCES users(id), closed_at timestamptz, subtotal numeric(18,2) NOT NULL DEFAULT 0, discount_amount numeric(18,2) NOT NULL DEFAULT 0,
        tax_amount numeric(18,2) NOT NULL DEFAULT 0, total_amount numeric(18,2) NOT NULL DEFAULT 0, amount_paid numeric(18,2) NOT NULL DEFAULT 0,
        balance_due numeric(18,2) NOT NULL DEFAULT 0, notes text, version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(business_id,tab_number), CHECK((tab_type='DINE_IN' AND service_table_id IS NOT NULL) OR (tab_type='TAKEAWAY' AND service_table_id IS NULL))
      );
      CREATE UNIQUE INDEX uq_active_tab_table ON sales_tabs(service_table_id) WHERE service_table_id IS NOT NULL AND status IN ('OPEN','PARTIALLY_PAID','PAID');
      CREATE INDEX idx_sales_tabs_status ON sales_tabs(business_id,branch_id,status); CREATE INDEX idx_sales_tabs_waiter ON sales_tabs(waiter_id,status); CREATE INDEX idx_sales_tabs_opened ON sales_tabs(opened_at);
      CREATE TABLE sales_orders (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), branch_id uuid NOT NULL REFERENCES branches(id), sales_tab_id uuid NOT NULL REFERENCES sales_tabs(id),
        order_number varchar(50) NOT NULL, status sales_order_status NOT NULL DEFAULT 'DRAFT', ordered_by uuid NOT NULL REFERENCES users(id), confirmed_by uuid REFERENCES users(id),
        confirmed_at timestamptz, notes text, version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,order_number)
      );
      CREATE INDEX idx_sales_orders_tab ON sales_orders(sales_tab_id,status); CREATE INDEX idx_sales_orders_branch ON sales_orders(branch_id,created_at);
      CREATE TABLE sales_order_lines (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), sales_order_id uuid NOT NULL REFERENCES sales_orders(id), menu_item_id uuid NOT NULL REFERENCES menu_items(id),
        product_id uuid NOT NULL REFERENCES products(id), preparation_station_id uuid REFERENCES preparation_stations(id), description varchar(255) NOT NULL, unit_id uuid NOT NULL REFERENCES units_of_measure(id),
        quantity numeric(18,4) NOT NULL CHECK(quantity > 0), unit_price numeric(18,2) NOT NULL DEFAULT 0, gross_amount numeric(18,2) NOT NULL DEFAULT 0, discount_amount numeric(18,2) NOT NULL DEFAULT 0,
        taxable_amount numeric(18,2) NOT NULL DEFAULT 0, tax_rate numeric(7,4) NOT NULL DEFAULT 0, tax_amount numeric(18,2) NOT NULL DEFAULT 0, line_total numeric(18,2) NOT NULL DEFAULT 0,
        tax_inclusive boolean NOT NULL DEFAULT false, line_status sales_line_status NOT NULL DEFAULT 'DRAFT', price_source varchar(50) NOT NULL DEFAULT 'UNRESOLVED', notes text,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_sales_lines_order ON sales_order_lines(sales_order_id); CREATE INDEX idx_sales_lines_menu ON sales_order_lines(menu_item_id); CREATE INDEX idx_sales_lines_station ON sales_order_lines(preparation_station_id,line_status);
      CREATE TABLE sales_inventory_reservations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), branch_id uuid NOT NULL REFERENCES branches(id), sales_tab_id uuid NOT NULL REFERENCES sales_tabs(id),
        sales_order_line_id uuid NOT NULL REFERENCES sales_order_lines(id), product_id uuid NOT NULL REFERENCES products(id), stock_location_id uuid NOT NULL REFERENCES stock_locations(id),
        quantity numeric(18,4) NOT NULL CHECK(quantity > 0), status reservation_status NOT NULL DEFAULT 'ACTIVE', created_at timestamptz NOT NULL DEFAULT now(), consumed_at timestamptz, released_at timestamptz
      );
      CREATE UNIQUE INDEX uq_active_sales_reservation ON sales_inventory_reservations(sales_order_line_id,product_id,stock_location_id) WHERE status='ACTIVE';
      CREATE INDEX idx_sales_reservations_tab ON sales_inventory_reservations(sales_tab_id,status); CREATE INDEX idx_sales_reservations_stock ON sales_inventory_reservations(stock_location_id,product_id,status);
      CREATE TABLE sales_discounts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), sales_tab_id uuid NOT NULL REFERENCES sales_tabs(id), sales_order_line_id uuid REFERENCES sales_order_lines(id),
        discount_type sales_discount_type NOT NULL, discount_value numeric(18,4) NOT NULL CHECK(discount_value >= 0), discount_amount numeric(18,2) NOT NULL CHECK(discount_amount >= 0),
        reason varchar(255) NOT NULL, applied_by uuid NOT NULL REFERENCES users(id), authorized_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(), voided_at timestamptz
      );

      CREATE TABLE order_tickets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), branch_id uuid NOT NULL REFERENCES branches(id), sales_tab_id uuid NOT NULL REFERENCES sales_tabs(id),
        sales_order_id uuid NOT NULL REFERENCES sales_orders(id), preparation_station_id uuid NOT NULL REFERENCES preparation_stations(id), ticket_number varchar(50) NOT NULL,
        status ticket_status NOT NULL DEFAULT 'PENDING', priority ticket_priority NOT NULL DEFAULT 'NORMAL', sent_at timestamptz NOT NULL DEFAULT now(), accepted_at timestamptz,
        started_at timestamptz, ready_at timestamptz, completed_at timestamptz, accepted_by uuid REFERENCES users(id), completed_by uuid REFERENCES users(id), version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,ticket_number), UNIQUE(sales_order_id,preparation_station_id)
      );
      CREATE INDEX idx_tickets_station_status ON order_tickets(branch_id,preparation_station_id,status); CREATE INDEX idx_tickets_sent ON order_tickets(sent_at); CREATE INDEX idx_tickets_order ON order_tickets(sales_order_id);
      CREATE TABLE order_ticket_lines (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_ticket_id uuid NOT NULL REFERENCES order_tickets(id), sales_order_line_id uuid NOT NULL REFERENCES sales_order_lines(id), product_id uuid NOT NULL REFERENCES products(id),
        description varchar(255) NOT NULL, quantity numeric(18,4) NOT NULL, notes text, status ticket_line_status NOT NULL DEFAULT 'PENDING', started_at timestamptz, ready_at timestamptz,
        completed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(order_ticket_id,sales_order_line_id)
      );

      CREATE TABLE order_payments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), branch_id uuid NOT NULL REFERENCES branches(id), sales_tab_id uuid NOT NULL REFERENCES sales_tabs(id),
        cashier_shift_id uuid NOT NULL REFERENCES cashier_shifts(id), payment_method_id uuid NOT NULL REFERENCES payment_methods(id), amount numeric(18,2) NOT NULL CHECK(amount > 0),
        tendered_amount numeric(18,2), change_amount numeric(18,2) NOT NULL DEFAULT 0 CHECK(change_amount >= 0), payment_reference varchar(150), status payment_status NOT NULL DEFAULT 'COMPLETED',
        received_by uuid NOT NULL REFERENCES users(id), received_at timestamptz NOT NULL DEFAULT now(), reversed_by uuid REFERENCES users(id), reversed_at timestamptz,
        reversal_reason text, idempotency_key varchar(100), created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX uq_payment_idempotency ON order_payments(business_id,idempotency_key) WHERE idempotency_key IS NOT NULL;
      CREATE INDEX idx_payments_tab ON order_payments(sales_tab_id,status); CREATE INDEX idx_payments_shift_method ON order_payments(cashier_shift_id,payment_method_id,status); CREATE INDEX idx_payments_received ON order_payments(received_at);
      CREATE TABLE shift_payment_summaries (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cashier_shift_id uuid NOT NULL REFERENCES cashier_shifts(id), payment_method_id uuid NOT NULL REFERENCES payment_methods(id),
        expected_amount numeric(18,2) NOT NULL, counted_amount numeric(18,2), variance_amount numeric(18,2), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(cashier_shift_id,payment_method_id)
      );

      CREATE TABLE receipts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), branch_id uuid NOT NULL REFERENCES branches(id), sales_tab_id uuid NOT NULL UNIQUE REFERENCES sales_tabs(id),
        receipt_number varchar(50) NOT NULL, receipt_type receipt_type NOT NULL DEFAULT 'SALE', issued_at timestamptz NOT NULL DEFAULT now(), issued_by uuid NOT NULL REFERENCES users(id),
        subtotal numeric(18,2) NOT NULL, discount_amount numeric(18,2) NOT NULL, taxable_amount numeric(18,2) NOT NULL, tax_amount numeric(18,2) NOT NULL,
        total_amount numeric(18,2) NOT NULL, amount_paid numeric(18,2) NOT NULL, change_amount numeric(18,2) NOT NULL DEFAULT 0, print_count integer NOT NULL DEFAULT 0,
        last_printed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,receipt_number)
      );
      CREATE INDEX idx_receipts_issued ON receipts(business_id,branch_id,issued_at);
      CREATE TABLE receipt_lines (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), receipt_id uuid NOT NULL REFERENCES receipts(id), product_id uuid NOT NULL REFERENCES products(id), description varchar(255) NOT NULL, quantity numeric(18,4) NOT NULL, unit_price numeric(18,2) NOT NULL, discount_amount numeric(18,2) NOT NULL, tax_rate numeric(7,4) NOT NULL, tax_amount numeric(18,2) NOT NULL, line_total numeric(18,2) NOT NULL);
      CREATE TABLE receipt_payments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), receipt_id uuid NOT NULL REFERENCES receipts(id), payment_method_name varchar(100) NOT NULL, amount numeric(18,2) NOT NULL, payment_reference varchar(150));

      CREATE TABLE expense_categories (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), code varchar(50) NOT NULL, name varchar(150) NOT NULL, description text,
        requires_reference boolean NOT NULL DEFAULT false, is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz, UNIQUE(business_id,code)
      );
      CREATE TABLE expenses (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), branch_id uuid NOT NULL REFERENCES branches(id), expense_category_id uuid NOT NULL REFERENCES expense_categories(id),
        cashier_shift_id uuid REFERENCES cashier_shifts(id), payment_method_id uuid NOT NULL REFERENCES payment_methods(id), document_number varchar(50) NOT NULL, expense_date timestamptz NOT NULL,
        description text NOT NULL, amount numeric(18,2) NOT NULL CHECK(amount > 0), payment_reference varchar(150), status posting_status NOT NULL DEFAULT 'DRAFT', notes text,
        created_by uuid NOT NULL REFERENCES users(id), posted_by uuid REFERENCES users(id), posted_at timestamptz, cancelled_by uuid REFERENCES users(id), cancelled_at timestamptz,
        cancellation_reason text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,document_number)
      );
      CREATE INDEX idx_expenses_date ON expenses(business_id,branch_id,expense_date); CREATE INDEX idx_expenses_shift ON expenses(cashier_shift_id,status); CREATE INDEX idx_expenses_category ON expenses(expense_category_id);
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`
      DROP TABLE expenses,expense_categories,receipt_payments,receipt_lines,receipts,shift_payment_summaries,order_payments,order_ticket_lines,order_tickets,sales_discounts,sales_inventory_reservations,sales_order_lines,sales_orders,sales_tabs,cash_movements,cashier_shifts,service_tables,payment_methods CASCADE;
      DROP TYPE ticket_priority,ticket_line_status,ticket_status,receipt_type,payment_status,cash_movement_type,cashier_shift_status,sales_discount_type,reservation_status,sales_line_status,sales_order_status,sales_tab_status,sales_tab_type,service_table_status;
      ALTER TYPE inventory_entry_type RENAME VALUE 'SALE_CONSUMPTION' TO 'FUTURE_SALE';
      ALTER TYPE inventory_entry_type RENAME VALUE 'SALE_CONSUMPTION_REVERSAL' TO 'FUTURE_SALE_REVERSAL';
    `);
  }
}
