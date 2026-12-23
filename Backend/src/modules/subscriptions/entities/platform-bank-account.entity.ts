import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('platform_bank_accounts')
export class PlatformBankAccount {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'bank_name', length: 150 }) bankName!: string;
  @Column({ name: 'account_name', length: 150 }) accountName!: string;
  @Column({ name: 'account_number', length: 100 }) accountNumber!: string;
  @Column({ name: 'branch_name', type: 'varchar', length: 150, nullable: true })
  branchName!: string | null;
  @Column({ length: 3, default: 'TZS' }) currency!: string;
  @Column({ type: 'text', nullable: true }) instructions!: string | null;
  @Column({ name: 'display_order', default: 0 }) displayOrder!: number;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
