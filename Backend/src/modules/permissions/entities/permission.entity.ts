import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
export enum PermissionScope {
  PLATFORM = 'PLATFORM',
  BUSINESS = 'BUSINESS',
  BRANCH = 'BRANCH',
}
@Entity('permissions')
export class Permission {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ length: 150, unique: true }) code!: string;
  @Column({ length: 150 }) name!: string;
  @Column({ length: 100 }) module!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ type: 'enum', enum: PermissionScope }) scope!: PermissionScope;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
