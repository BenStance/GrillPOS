import type { MigrationInterface, QueryRunner } from 'typeorm';

export class PosOrderTypes1700000011000 implements MigrationInterface {
  name = 'PosOrderTypes1700000011000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE sales_tab_type ADD VALUE IF NOT EXISTS 'DELIVERY'`,
    );
    await queryRunner.query(
      `ALTER TYPE sales_tab_type ADD VALUE IF NOT EXISTS 'BAR_COUNTER'`,
    );
    await queryRunner.query(
      `ALTER TABLE sales_tabs DROP CONSTRAINT IF EXISTS sales_tabs_check`,
    );
    await queryRunner.query(
      `ALTER TABLE sales_tabs ADD CONSTRAINT sales_tabs_table_type_check CHECK (
        (tab_type='DINE_IN' AND service_table_id IS NOT NULL)
        OR (tab_type<>'DINE_IN' AND service_table_id IS NULL)
      )`,
    );
  }

  async down(): Promise<void> {
    throw new Error('Safety: PostgreSQL enum values are forward-only');
  }
}
