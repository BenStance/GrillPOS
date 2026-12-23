import type { MigrationInterface, QueryRunner } from 'typeorm';

export class NotificationInboxIndexes1700000010000 implements MigrationInterface {
  name = 'NotificationInboxIndexes1700000010000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_notifications_user_inbox
       ON notifications(user_id,read_at,created_at DESC)
       WHERE archived_at IS NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_notifications_user_inbox`,
    );
  }
}
