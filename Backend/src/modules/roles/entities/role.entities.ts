import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
@Entity('roles')
@Unique(['businessId', 'code'])
@Index(['businessId', 'isActive'])
export class Role {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid', nullable: true }) businessId!:
    string | null;
  @Column({ length: 100 }) name!: string;
  @Column({ length: 100 }) code!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ name: 'is_system_role', default: false }) isSystemRole!: boolean;
  @Column({ name: 'is_editable', default: true }) isEditable!: boolean;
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
@Entity('role_permissions')
export class RolePermission {
  @PrimaryColumn({ name: 'role_id', type: 'uuid' }) roleId!: string;
  @PrimaryColumn({ name: 'permission_id', type: 'uuid' }) permissionId!: string;
  @Column({
    name: 'granted_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  grantedAt!: Date;
  @Column({ name: 'granted_by', type: 'uuid', nullable: true }) grantedBy!:
    string | null;
}
