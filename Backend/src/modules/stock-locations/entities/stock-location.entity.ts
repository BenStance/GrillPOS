import {
  BeforeInsert,
  BeforeUpdate,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Branch } from '../../branches/entities/branch.entity.js';
import { Business } from '../../businesses/entities/business.entity.js';
export enum LocationType {
  MAIN_STORE = 'MAIN_STORE',
  BAR = 'BAR',
  KITCHEN = 'KITCHEN',
  GRILL = 'GRILL',
  COLD_ROOM = 'COLD_ROOM',
  DAMAGE = 'DAMAGE',
  OTHER = 'OTHER',
}
export enum LocationStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}
@Entity('stock_locations')
@Unique(['businessId', 'branchId', 'code'])
@Index(['businessId', 'branchId', 'status'])
export class StockLocation {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'branch_id', type: 'uuid' }) branchId!: string;
  @Column({ length: 30 }) code!: string;
  @Column({ length: 150 }) name!: string;
  @Column({ name: 'location_type', type: 'enum', enum: LocationType })
  locationType!: LocationType;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ name: 'is_default', default: false }) isDefault!: boolean;
  @Column({ name: 'allow_receiving', default: false }) allowReceiving!: boolean;
  @Column({ name: 'allow_sales', default: false }) allowSales!: boolean;
  @Column({ name: 'allow_negative_stock', default: false })
  allowNegativeStock!: boolean;
  @Column({
    type: 'enum',
    enum: LocationStatus,
    default: LocationStatus.ACTIVE,
  })
  status!: LocationStatus;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
  @ManyToOne(() => Business)
  @JoinColumn({ name: 'business_id' })
  business!: Business;
  @ManyToOne(() => Branch) @JoinColumn({ name: 'branch_id' }) branch!: Branch;
  @BeforeInsert() @BeforeUpdate() normalize() {
    this.code = this.code.trim().toUpperCase();
  }
}
