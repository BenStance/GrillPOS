import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ShiftIdempotency1700000012000 implements MigrationInterface {
  name = 'ShiftIdempotency1700000012000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE cashier_shifts
        ADD COLUMN IF NOT EXISTS opening_idempotency_key varchar(100),
        ADD COLUMN IF NOT EXISTS closing_idempotency_key varchar(100);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_shift_open_idempotency
        ON cashier_shifts(business_id, opening_idempotency_key)
        WHERE opening_idempotency_key IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS uq_shift_close_idempotency
        ON cashier_shifts(business_id, closing_idempotency_key)
        WHERE closing_idempotency_key IS NOT NULL;

      ALTER TABLE cash_movements
        ADD COLUMN IF NOT EXISTS idempotency_key varchar(100);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_cash_movement_idempotency
        ON cash_movements(business_id, idempotency_key)
        WHERE idempotency_key IS NOT NULL;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS uq_cash_movement_idempotency;
      ALTER TABLE cash_movements DROP COLUMN IF EXISTS idempotency_key;
      DROP INDEX IF EXISTS uq_shift_close_idempotency;
      DROP INDEX IF EXISTS uq_shift_open_idempotency;
      ALTER TABLE cashier_shifts
        DROP COLUMN IF EXISTS closing_idempotency_key,
        DROP COLUMN IF EXISTS opening_idempotency_key;
    `);
  }
}
