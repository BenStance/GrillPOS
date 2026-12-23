import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { User } from '../../auth/entities/user.entity.js';
import type { Branch } from '../../branches/entities/branch.entity.js';
import type { Business } from './business.entity.js';
@Entity('business_users')
@Unique(['businessId', 'userId'])
@Index(['businessId', 'isActive'])
export class BusinessUser {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId!: string;
  @Column({ name: 'default_branch_id', type: 'uuid', nullable: true })
  defaultBranchId!: string | null;
  @Column({ name: 'is_owner', default: false }) isOwner!: boolean;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @Column({
    name: 'joined_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  joinedAt!: Date;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @ManyToOne('Business', 'memberships')
  @JoinColumn({ name: 'business_id' })
  business!: Business;
  @ManyToOne('User', 'memberships')
  @JoinColumn({ name: 'user_id' })
  user!: User;
  @ManyToOne('Branch', { nullable: true })
  @JoinColumn({ name: 'default_branch_id' })
  defaultBranch!: Branch | null;
}
