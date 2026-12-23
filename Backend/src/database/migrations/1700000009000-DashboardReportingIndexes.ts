import type { MigrationInterface, QueryRunner } from 'typeorm';

export class DashboardReportingIndexes1700000009000 implements MigrationInterface {
  name = 'DashboardReportingIndexes1700000009000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_dashboard_subscription_revenue
        ON subscription_payment_submissions(reviewed_at,plan_id,billing_cycle)
        WHERE status='APPROVED';
      CREATE INDEX IF NOT EXISTS idx_dashboard_expiring_stock
        ON inventory_ledger_entries(business_id,branch_id,expiry_date)
        WHERE remaining_quantity>0 AND expiry_date IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_dashboard_failed_notification_delivery
        ON notification_deliveries(updated_at DESC)
        WHERE status='FAILED';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_dashboard_failed_notification_delivery;
      DROP INDEX IF EXISTS idx_dashboard_expiring_stock;
      DROP INDEX IF EXISTS idx_dashboard_subscription_revenue;
    `);
  }
}
