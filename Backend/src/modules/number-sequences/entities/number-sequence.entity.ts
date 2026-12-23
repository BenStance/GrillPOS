import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
export enum ResetPeriod {
  NEVER = 'NEVER',
  DAILY = 'DAILY',
  MONTHLY = 'MONTHLY',
  YEARLY = 'YEARLY',
}
@Entity('number_sequences')
@Index(['businessId', 'branchId', 'documentType'], { unique: true })
export class NumberSequence {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'branch_id', type: 'uuid', nullable: true }) branchId!:
    string | null;
  @Column({ name: 'document_type', length: 50 }) documentType!: string;
  @Column({ length: 20 }) prefix!: string;
  @Column({ type: 'varchar', length: 20, nullable: true }) suffix!:
    string | null;
  @Column({ name: 'next_number', type: 'bigint' }) nextNumber!: string;
  @Column({ name: 'increment_by', default: 1 }) incrementBy!: number;
  @Column({ default: 6 }) padding!: number;
  @Column({
    name: 'reset_period',
    type: 'enum',
    enum: ResetPeriod,
    default: ResetPeriod.NEVER,
  })
  resetPeriod!: ResetPeriod;
  @Column({ name: 'last_reset_date', type: 'date', nullable: true })
  lastResetDate!: string | null;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
