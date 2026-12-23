import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InventoryNumberSequences1700000014000 implements MigrationInterface {
  name = 'InventoryNumberSequences1700000014000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO number_sequences(business_id,branch_id,document_type,prefix,padding)
      SELECT b.id,NULL,v.document_type,v.prefix,6
      FROM businesses b
      CROSS JOIN (VALUES
        ('STOCK_ADJUSTMENT','ADJ-'),
        ('STOCK_TRANSFER','TRF-'),
        ('STOCK_COUNT','CNT-'),
        ('STOCK_REQUISITION','REQ-')
      ) AS v(document_type,prefix)
      WHERE NOT EXISTS (
        SELECT 1 FROM number_sequences n
        WHERE n.business_id=b.id AND n.branch_id IS NULL AND n.document_type=v.document_type
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM number_sequences
      WHERE branch_id IS NULL
        AND document_type IN ('STOCK_ADJUSTMENT','STOCK_TRANSFER','STOCK_COUNT','STOCK_REQUISITION')
        AND next_number=1
    `);
  }
}
