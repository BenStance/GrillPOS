import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
@Entity('tax_rates')
@Unique(['businessId', 'code'])
@Index(['businessId', 'isActive'])
export class TaxRate {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ length: 30 }) code!: string;
  @Column({ length: 100 }) name!: string;
  @Column({ type: 'numeric', precision: 7, scale: 4 }) rate!: string;
  @Column({ name: 'is_default', default: false }) isDefault!: boolean;
  @Column({ name: 'is_inclusive', default: true }) isInclusive!: boolean;
  @Column({ name: 'effective_from', type: 'date', nullable: true })
  effectiveFrom!: string | null;
  @Column({ name: 'effective_to', type: 'date', nullable: true }) effectiveTo!:
    string | null;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @Column({ name: 'created_by', type: 'uuid', nullable: true }) createdBy!:
    string | null;
  @Column({ name: 'updated_by', type: 'uuid', nullable: true }) updatedBy!:
    string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
