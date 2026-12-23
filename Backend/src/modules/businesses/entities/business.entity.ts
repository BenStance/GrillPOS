import {
  BeforeInsert,
  BeforeUpdate,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Branch } from '../../branches/entities/branch.entity.js';
import type { BusinessUser } from './business-user.entity.js';
export enum BusinessStatus {
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
}
@Entity('businesses')
export class Business {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ length: 200 }) name!: string;
  @Column({ name: 'legal_name', type: 'varchar', length: 200, nullable: true })
  legalName!: string | null;
  @Column({ length: 50, unique: true }) code!: string;
  @Column({
    name: 'registration_number',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  registrationNumber!: string | null;
  @Column({ type: 'varchar', length: 50, nullable: true }) tin!: string | null;
  @Column({ type: 'varchar', length: 50, nullable: true }) vrn!: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) email!:
    string | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) phone!:
    string | null;
  @Column({ type: 'text', nullable: true }) address!: string | null;
  @Column({ type: 'varchar', length: 100, nullable: true }) city!:
    string | null;
  @Column({ type: 'varchar', length: 100, nullable: true }) region!:
    string | null;
  @Column({ name: 'currency_code', length: 3, default: 'TZS' })
  currencyCode!: string;
  @Column({ length: 100, default: 'Africa/Dar_es_Salaam' }) timezone!: string;
  @Column({
    type: 'enum',
    enum: BusinessStatus,
    default: BusinessStatus.PENDING_APPROVAL,
  })
  status!: BusinessStatus;
  @Column({ name: 'trial_consumed', default: false }) trialConsumed!: boolean;
  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt!: Date | null;
  @Column({ name: 'approved_by', type: 'uuid', nullable: true }) approvedBy!:
    string | null;
  @Column({ name: 'rejected_at', type: 'timestamptz', nullable: true })
  rejectedAt!: Date | null;
  @Column({ name: 'rejected_by', type: 'uuid', nullable: true }) rejectedBy!:
    string | null;
  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason!: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
  @OneToMany('BusinessUser', 'business')
  memberships!: BusinessUser[];
  @OneToMany('Branch', 'business') branches!: Branch[];
  @BeforeInsert() @BeforeUpdate() normalize() {
    this.code = this.code.trim().toUpperCase();
    if (this.email) this.email = this.email.trim().toLowerCase();
  }
}
