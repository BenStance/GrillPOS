import { Column, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
@Entity('user_roles')
@Index(['businessUserId', 'isActive'])
@Index(['roleId'])
@Index(['branchId'])
export class UserRole {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_user_id', type: 'uuid' }) businessUserId!: string;
  @Column({ name: 'role_id', type: 'uuid' }) roleId!: string;
  @Column({ name: 'branch_id', type: 'uuid', nullable: true }) branchId!:
    string | null;
  @Column({
    name: 'assigned_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  assignedAt!: Date;
  @Column({ name: 'assigned_by', type: 'uuid', nullable: true }) assignedBy!:
    string | null;
  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
}
@Entity('business_user_branches')
@Unique(['businessUserId', 'branchId'])
@Index(['businessUserId', 'isActive'])
@Index(['branchId'])
export class BusinessUserBranch {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_user_id', type: 'uuid' }) businessUserId!: string;
  @Column({ name: 'branch_id', type: 'uuid' }) branchId!: string;
  @Column({ name: 'is_default', default: false }) isDefault!: boolean;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @Column({
    name: 'assigned_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  assignedAt!: Date;
  @Column({ name: 'assigned_by', type: 'uuid', nullable: true }) assignedBy!:
    string | null;
}
