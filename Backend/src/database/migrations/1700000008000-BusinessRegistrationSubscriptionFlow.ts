import type { MigrationInterface, QueryRunner } from 'typeorm';

export class BusinessRegistrationSubscriptionFlow1700000008000 implements MigrationInterface {
  name = 'BusinessRegistrationSubscriptionFlow1700000008000';
  async up(q: QueryRunner) {
    await q.query(`
      ALTER TYPE business_status RENAME TO business_status_old;
      CREATE TYPE business_status AS ENUM('PENDING_APPROVAL','APPROVED','REJECTED','SUSPENDED');
      ALTER TABLE businesses ALTER COLUMN status DROP DEFAULT;
      ALTER TABLE businesses ALTER COLUMN status TYPE business_status USING
        (CASE status::text WHEN 'ACTIVE' THEN 'APPROVED' WHEN 'SUSPENDED' THEN 'SUSPENDED' ELSE 'PENDING_APPROVAL' END)::business_status;
      ALTER TABLE businesses ALTER COLUMN status SET DEFAULT 'PENDING_APPROVAL';
      DROP TYPE business_status_old;
      ALTER TABLE businesses ADD COLUMN trial_consumed boolean NOT NULL DEFAULT false,
        ADD COLUMN approved_at timestamptz, ADD COLUMN approved_by uuid REFERENCES users(id),
        ADD COLUMN rejected_at timestamptz, ADD COLUMN rejected_by uuid REFERENCES users(id),
        ADD COLUMN rejection_reason text;
      UPDATE businesses SET trial_consumed=true,approved_at=coalesce(updated_at,created_at) WHERE status='APPROVED';
      CREATE INDEX idx_businesses_approval_queue ON businesses(status,created_at DESC);

      DROP INDEX IF EXISTS uq_current_subscription;
      ALTER TYPE subscription_status RENAME TO subscription_status_old;
      CREATE TYPE subscription_status AS ENUM('PENDING_BUSINESS_APPROVAL','TRIAL_ACTIVE','TRIAL_EXPIRED','PAYMENT_PENDING','ACTIVE','EXPIRED','REJECTED','SUSPENDED');
      ALTER TABLE subscriptions ALTER COLUMN status TYPE subscription_status USING
        (CASE status::text WHEN 'TRIAL' THEN 'TRIAL_ACTIVE' WHEN 'ACTIVE' THEN 'ACTIVE' WHEN 'SUSPENDED' THEN 'SUSPENDED' WHEN 'PAST_DUE' THEN 'EXPIRED' WHEN 'CANCELLED' THEN 'EXPIRED' ELSE 'EXPIRED' END)::subscription_status;
      DROP TYPE subscription_status_old;
      ALTER TABLE subscriptions ALTER COLUMN starts_at DROP NOT NULL, ALTER COLUMN expires_at DROP NOT NULL;
      ALTER TABLE subscriptions ADD COLUMN billing_cycle billing_period,
        ADD COLUMN is_trial boolean NOT NULL DEFAULT false,
        ADD COLUMN trial_started_at timestamptz,
        ADD COLUMN approved_at timestamptz,
        ADD COLUMN approved_by uuid REFERENCES users(id);
      UPDATE subscriptions s SET billing_cycle=p.billing_period,is_trial=(s.status='TRIAL_ACTIVE'),trial_started_at=CASE WHEN s.status='TRIAL_ACTIVE' THEN s.starts_at END FROM subscription_plans p WHERE p.id=s.plan_id;
      ALTER TABLE subscriptions ALTER COLUMN billing_cycle SET NOT NULL;
      CREATE UNIQUE INDEX uq_current_subscription ON subscriptions(business_id) WHERE status IN('PENDING_BUSINESS_APPROVAL','TRIAL_ACTIVE','PAYMENT_PENDING','ACTIVE');
      CREATE INDEX idx_subscriptions_trial_expiry ON subscriptions(status,trial_ends_at);
      CREATE INDEX idx_subscriptions_paid_expiry ON subscriptions(status,expires_at);

      ALTER TABLE subscription_plans ADD COLUMN monthly_price numeric(18,2), ADD COLUMN annual_price numeric(18,2);
      UPDATE subscription_plans SET monthly_price=CASE WHEN billing_period='MONTHLY' THEN price END,annual_price=CASE WHEN billing_period='ANNUAL' THEN price END;

      CREATE TYPE payment_submission_status AS ENUM('PENDING_APPROVAL','APPROVED','REJECTED');
      CREATE TABLE subscription_payment_submissions(
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id),
        subscription_id uuid NOT NULL REFERENCES subscriptions(id), plan_id uuid NOT NULL REFERENCES subscription_plans(id),
        billing_cycle billing_period NOT NULL, amount numeric(18,2) NOT NULL, currency varchar(3) NOT NULL DEFAULT 'TZS',
        payment_reference varchar(150) NOT NULL, payment_date date NOT NULL, proof_storage_key text NOT NULL,
        proof_original_name varchar(255) NOT NULL, proof_mime_type varchar(100) NOT NULL, proof_size integer NOT NULL,
        status payment_submission_status NOT NULL DEFAULT 'PENDING_APPROVAL', submitted_by uuid NOT NULL REFERENCES users(id),
        submitted_at timestamptz NOT NULL DEFAULT now(), reviewed_by uuid REFERENCES users(id), reviewed_at timestamptz,
        rejection_reason text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
      CREATE INDEX idx_payment_submission_tenant ON subscription_payment_submissions(business_id,status,submitted_at DESC);
      CREATE INDEX idx_payment_submission_queue ON subscription_payment_submissions(status,submitted_at);
      CREATE UNIQUE INDEX uq_pending_payment_submission ON subscription_payment_submissions(business_id) WHERE status='PENDING_APPROVAL';

      CREATE TABLE platform_bank_accounts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bank_name varchar(150) NOT NULL,
        account_name varchar(150) NOT NULL,account_number varchar(100) NOT NULL,branch_name varchar(150),currency varchar(3) NOT NULL DEFAULT 'TZS',
        instructions text,display_order integer NOT NULL DEFAULT 0,is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
      CREATE INDEX idx_platform_bank_active ON platform_bank_accounts(is_active,display_order);
    `);
  }
  async down(q: QueryRunner) {
    await q.query(
      `DROP TABLE IF EXISTS subscription_payment_submissions; DROP TYPE IF EXISTS payment_submission_status; DROP TABLE IF EXISTS platform_bank_accounts;`,
    );
  }
}
