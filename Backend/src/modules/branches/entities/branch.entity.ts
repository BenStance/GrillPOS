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
import type { Business } from '../../businesses/entities/business.entity.js';
export enum BranchStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}
@Entity('branches')
@Unique(['businessId', 'code'])
@Index(['businessId', 'status'])
export class Branch {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ length: 30 }) code!: string;
  @Column({ length: 150 }) name!: string;
  @Column({ type: 'varchar', length: 30, nullable: true }) phone!:
    string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) email!:
    string | null;
  @Column({ type: 'text', nullable: true }) address!: string | null;
  @Column({ type: 'varchar', length: 100, nullable: true }) city!:
    string | null;
  @Column({ type: 'varchar', length: 100, nullable: true }) region!:
    string | null;
  @Column({ type: 'varchar', length: 100, nullable: true }) timezone!:
    string | null;
  @Column({ name: 'is_main_branch', default: false }) isMainBranch!: boolean;
  @Column({ type: 'enum', enum: BranchStatus, default: BranchStatus.ACTIVE })
  status!: BranchStatus;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
  @ManyToOne('Business', 'branches')
  @JoinColumn({ name: 'business_id' })
  business!: Business;
  @BeforeInsert() @BeforeUpdate() normalize() {
    this.code = this.code.trim().toUpperCase();
    if (this.email) this.email = this.email.trim().toLowerCase();
  }
}
