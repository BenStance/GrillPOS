import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
@Entity('audit_logs')
@Index(['businessId', 'createdAt'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid', nullable: true }) businessId!:
    string | null;
  @Column({ name: 'branch_id', type: 'uuid', nullable: true }) branchId!:
    string | null;
  @Column({ name: 'user_id', type: 'uuid', nullable: true }) userId!:
    string | null;
  @Column({ length: 100 }) action!: string;
  @Column({ length: 100, default: 'LEGACY' }) module!: string;
  @Column({ name: 'entity_type', length: 100 }) entityType!: string;
  @Column({ name: 'entity_id', type: 'uuid', nullable: true }) entityId!:
    string | null;
  @Column({ name: 'entity_reference', type: 'varchar', length: 150, nullable: true })
  entityReference!: string | null;
  @Column({
    name: 'event_category',
    type: 'enum',
    enum: ['SECURITY', 'MASTER_DATA', 'TRANSACTION', 'CONFIGURATION', 'SYSTEM'],
    default: 'SYSTEM',
  })
  eventCategory!: string;
  @Column({
    type: 'enum',
    enum: ['SUCCESS', 'FAILURE', 'DENIED'],
    default: 'SUCCESS',
  })
  outcome!: string;
  @Column({
    type: 'enum',
    enum: ['INFO', 'WARNING', 'CRITICAL'],
    default: 'INFO',
  })
  severity!: string;
  @Column({ name: 'old_values', type: 'jsonb', nullable: true })
  oldValues!: Record<string, unknown> | null;
  @Column({ name: 'new_values', type: 'jsonb', nullable: true })
  newValues!: Record<string, unknown> | null;
  @Column({ type: 'jsonb', nullable: true }) metadata!: Record<
    string,
    unknown
  > | null;
  @Column({ type: 'text', nullable: true }) reason!: string | null;
  @Column({ name: 'request_id', type: 'uuid', nullable: true }) requestId!:
    string | null;
  @Column({ name: 'correlation_id', type: 'uuid', nullable: true })
  correlationId!: string | null;
  @Column({ name: 'ip_address', type: 'varchar', length: 100, nullable: true })
  ipAddress!: string | null;
  @Column({ name: 'user_agent', type: 'text', nullable: true }) userAgent!:
    string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
