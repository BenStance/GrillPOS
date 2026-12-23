import type { MigrationInterface, QueryRunner } from 'typeorm';
export class InitialPhaseOne1700000000000 implements MigrationInterface {
  name = 'InitialPhaseOne1700000000000';
  async up(q: QueryRunner) {
    await q.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"; CREATE TYPE platform_role AS ENUM('PLATFORM_ADMIN','STANDARD_USER'); CREATE TYPE business_status AS ENUM('ACTIVE','SUSPENDED','INACTIVE'); CREATE TYPE branch_status AS ENUM('ACTIVE','INACTIVE'); CREATE TYPE billing_period AS ENUM('MONTHLY','ANNUAL'); CREATE TYPE subscription_status AS ENUM('TRIAL','ACTIVE','PAST_DUE','SUSPENDED','CANCELLED','EXPIRED'); CREATE TYPE location_type AS ENUM('MAIN_STORE','BAR','KITCHEN','GRILL','COLD_ROOM','DAMAGE','OTHER'); CREATE TYPE location_status AS ENUM('ACTIVE','INACTIVE'); CREATE TYPE mfa_challenge_type AS ENUM('LOGIN','EMAIL_VERIFICATION'); CREATE TYPE product_type AS ENUM('INVENTORY','INGREDIENT','FINISHED_GOOD','SERVICE');
CREATE TABLE users(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),first_name varchar(100) NOT NULL,last_name varchar(100) NOT NULL,email varchar(255) NOT NULL UNIQUE,phone varchar(30),password_hash text,platform_role platform_role NOT NULL DEFAULT 'STANDARD_USER',email_verified_at timestamptz,mfa_enabled boolean NOT NULL DEFAULT true,failed_login_attempts int NOT NULL DEFAULT 0,locked_until timestamptz,last_login_at timestamptz,password_changed_at timestamptz,is_active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()); CREATE UNIQUE INDEX uq_users_email_lower ON users(lower(email));
CREATE TABLE businesses(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),name varchar(200) NOT NULL,legal_name varchar(200),code varchar(50) NOT NULL UNIQUE,registration_number varchar(100),tin varchar(50),vrn varchar(50),email varchar(255),phone varchar(30),address text,city varchar(100),region varchar(100),currency_code varchar(3) NOT NULL DEFAULT 'TZS',timezone varchar(100) NOT NULL DEFAULT 'Africa/Dar_es_Salaam',status business_status NOT NULL DEFAULT 'ACTIVE',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),deleted_at timestamptz);
CREATE TABLE branches(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),business_id uuid NOT NULL REFERENCES businesses(id),code varchar(30) NOT NULL,name varchar(150) NOT NULL,phone varchar(30),email varchar(255),address text,city varchar(100),region varchar(100),timezone varchar(100),is_main_branch boolean NOT NULL DEFAULT false,status branch_status NOT NULL DEFAULT 'ACTIVE',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),deleted_at timestamptz,UNIQUE(business_id,code)); CREATE INDEX idx_branches_tenant_status ON branches(business_id,status) WHERE deleted_at IS NULL; CREATE UNIQUE INDEX uq_one_main_branch ON branches(business_id) WHERE is_main_branch=true AND deleted_at IS NULL;
CREATE TABLE business_users(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),business_id uuid NOT NULL REFERENCES businesses(id),user_id uuid NOT NULL REFERENCES users(id),default_branch_id uuid REFERENCES branches(id),is_owner boolean NOT NULL DEFAULT false,is_active boolean NOT NULL DEFAULT true,joined_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(business_id,user_id)); CREATE INDEX idx_business_users_access ON business_users(user_id,business_id,is_active);
CREATE TABLE subscription_plans(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),name varchar(100) NOT NULL,code varchar(50) NOT NULL UNIQUE,description text,billing_period billing_period NOT NULL,price numeric(18,2) NOT NULL,maximum_branches int,maximum_users int,trial_days int NOT NULL DEFAULT 0,features jsonb NOT NULL DEFAULT '{}',is_active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE subscriptions(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),business_id uuid NOT NULL REFERENCES businesses(id),plan_id uuid NOT NULL REFERENCES subscription_plans(id),status subscription_status NOT NULL,starts_at timestamptz NOT NULL,expires_at timestamptz NOT NULL,trial_ends_at timestamptz,grace_period_ends_at timestamptz,cancelled_at timestamptz,cancellation_reason text,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX idx_subscriptions_current ON subscriptions(business_id,status,expires_at DESC); CREATE UNIQUE INDEX uq_current_subscription ON subscriptions(business_id) WHERE status IN('TRIAL','ACTIVE');
CREATE TABLE subscription_payments(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),subscription_id uuid NOT NULL REFERENCES subscriptions(id),amount numeric(18,2) NOT NULL,payment_method varchar(50) NOT NULL,payment_reference varchar(150),paid_at timestamptz NOT NULL,notes text,recorded_by uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX idx_subscription_payments_subscription ON subscription_payments(subscription_id,paid_at DESC);
CREATE TABLE stock_locations(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),business_id uuid NOT NULL REFERENCES businesses(id),branch_id uuid NOT NULL REFERENCES branches(id),code varchar(30) NOT NULL,name varchar(150) NOT NULL,location_type location_type NOT NULL,description text,is_default boolean NOT NULL DEFAULT false,allow_receiving boolean NOT NULL DEFAULT false,allow_sales boolean NOT NULL DEFAULT false,allow_negative_stock boolean NOT NULL DEFAULT false,status location_status NOT NULL DEFAULT 'ACTIVE',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),deleted_at timestamptz,UNIQUE(business_id,branch_id,code)); CREATE INDEX idx_locations_tenant_branch ON stock_locations(business_id,branch_id,status) WHERE deleted_at IS NULL; CREATE UNIQUE INDEX uq_default_location ON stock_locations(branch_id) WHERE is_default=true AND deleted_at IS NULL;
CREATE TABLE mfa_challenges(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),user_id uuid NOT NULL REFERENCES users(id),challenge_type mfa_challenge_type NOT NULL,otp_hash text NOT NULL,expires_at timestamptz NOT NULL,attempts int NOT NULL DEFAULT 0,maximum_attempts int NOT NULL DEFAULT 5,used_at timestamptz,invalidated_at timestamptz,requested_ip varchar(100),user_agent text,created_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX idx_mfa_user_created ON mfa_challenges(user_id,created_at DESC);
CREATE TABLE refresh_tokens(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),user_id uuid NOT NULL REFERENCES users(id),token_family_id uuid NOT NULL,lookup_hash varchar(64) NOT NULL UNIQUE,token_hash text NOT NULL,expires_at timestamptz NOT NULL,revoked_at timestamptz,replaced_by_token_id uuid REFERENCES refresh_tokens(id),created_ip varchar(100),user_agent text,created_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX idx_refresh_family ON refresh_tokens(token_family_id); CREATE INDEX idx_refresh_user_active ON refresh_tokens(user_id,expires_at) WHERE revoked_at IS NULL;
CREATE TABLE password_reset_tokens(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),user_id uuid NOT NULL REFERENCES users(id),token_hash varchar(64) NOT NULL UNIQUE,expires_at timestamptz NOT NULL,used_at timestamptz,requested_ip varchar(100),created_at timestamptz NOT NULL DEFAULT now()); CREATE TABLE account_activation_tokens(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),user_id uuid NOT NULL REFERENCES users(id),token_hash varchar(64) NOT NULL UNIQUE,expires_at timestamptz NOT NULL,used_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE audit_logs(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),business_id uuid REFERENCES businesses(id),branch_id uuid REFERENCES branches(id),user_id uuid REFERENCES users(id),action varchar(100) NOT NULL,entity_type varchar(100) NOT NULL,entity_id uuid,old_values jsonb,new_values jsonb,ip_address varchar(100),user_agent text,created_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX idx_audit_tenant_created ON audit_logs(business_id,created_at DESC);
CREATE TABLE product_categories(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),business_id uuid NOT NULL REFERENCES businesses(id),parent_id uuid REFERENCES product_categories(id),name varchar(150) NOT NULL,code varchar(50) NOT NULL,category_type varchar(20) NOT NULL,is_active boolean NOT NULL DEFAULT true,UNIQUE(business_id,code)); CREATE TABLE units_of_measure(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),business_id uuid NOT NULL REFERENCES businesses(id),name varchar(100) NOT NULL,symbol varchar(20) NOT NULL,unit_type varchar(10) NOT NULL,is_base_unit boolean NOT NULL DEFAULT false,is_active boolean NOT NULL DEFAULT true); CREATE TABLE products(id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),business_id uuid NOT NULL REFERENCES businesses(id),category_id uuid NOT NULL REFERENCES product_categories(id),base_unit_id uuid NOT NULL REFERENCES units_of_measure(id),sku varchar(100) NOT NULL,barcode varchar(100),name varchar(200) NOT NULL,description text,product_type product_type NOT NULL,track_inventory boolean NOT NULL DEFAULT true,allow_negative_stock boolean NOT NULL DEFAULT false,minimum_stock numeric(18,4) NOT NULL DEFAULT 0,standard_cost numeric(18,2) NOT NULL DEFAULT 0,is_active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),deleted_at timestamptz,UNIQUE(business_id,sku)); CREATE INDEX idx_products_business_name ON products(business_id,name);`);
  }
  async down(q: QueryRunner) {
    for (const t of [
      'products',
      'units_of_measure',
      'product_categories',
      'audit_logs',
      'account_activation_tokens',
      'password_reset_tokens',
      'refresh_tokens',
      'mfa_challenges',
      'stock_locations',
      'subscription_payments',
      'subscriptions',
      'subscription_plans',
      'business_users',
      'branches',
      'businesses',
      'users',
    ])
      await q.query(`DROP TABLE IF EXISTS ${t} CASCADE`);
    for (const t of [
      'product_type',
      'mfa_challenge_type',
      'location_status',
      'location_type',
      'subscription_status',
      'billing_period',
      'branch_status',
      'business_status',
      'platform_role',
    ])
      await q.query(`DROP TYPE IF EXISTS ${t}`);
  }
}
