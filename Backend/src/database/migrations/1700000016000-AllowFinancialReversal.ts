import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowFinancialReversal1700000016000 implements MigrationInterface {
  name = 'AllowFinancialReversal1700000016000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION prevent_gl_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_TABLE_NAME = 'financial_transactions' AND TG_OP = 'UPDATE' THEN
          IF OLD.status = 'POSTED' AND NEW.status = 'REVERSED'
             AND NEW.reversal_transaction_id IS NOT NULL
             AND (to_jsonb(NEW) - 'status' - 'reversal_transaction_id')
               = (to_jsonb(OLD) - 'status' - 'reversal_transaction_id') THEN
            RETURN NEW;
          END IF;
        END IF;
        RAISE EXCEPTION 'posted financial records are immutable';
      END $$;
    `);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION prevent_gl_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'posted financial records are immutable';
      END $$;
    `);
  }
}
