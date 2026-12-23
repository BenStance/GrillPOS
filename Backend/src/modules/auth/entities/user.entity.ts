import {
  BeforeInsert,
  BeforeUpdate,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { BusinessUser } from '../../businesses/entities/business-user.entity.js';
export enum PlatformRole {
  PLATFORM_ADMIN = 'PLATFORM_ADMIN',
  STANDARD_USER = 'STANDARD_USER',
}
@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'first_name', length: 100 }) firstName!: string;
  @Column({ name: 'last_name', length: 100 }) lastName!: string;
  @Index({ unique: true }) @Column({ length: 255 }) email!: string;
  @Column({ type: 'varchar', length: 30, nullable: true }) phone!:
    string | null;
  @Column({
    name: 'password_hash',
    type: 'text',
    nullable: true,
    select: false,
  })
  passwordHash!: string | null;
  @Column({
    name: 'platform_role',
    type: 'enum',
    enum: PlatformRole,
    default: PlatformRole.STANDARD_USER,
  })
  platformRole!: PlatformRole;
  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt!: Date | null;
  @Column({ name: 'mfa_enabled', default: true }) mfaEnabled!: boolean;
  @Column({ name: 'failed_login_attempts', default: 0 })
  failedLoginAttempts!: number;
  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil!: Date | null;
  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt!: Date | null;
  @Column({ name: 'password_changed_at', type: 'timestamptz', nullable: true })
  passwordChangedAt!: Date | null;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @OneToMany('BusinessUser', 'user') memberships!: BusinessUser[];
  @BeforeInsert() @BeforeUpdate() normalize() {
    this.email = this.email.trim().toLowerCase();
  }
}
