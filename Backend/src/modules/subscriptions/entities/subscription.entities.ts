import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity.js';
import { Business } from '../../businesses/entities/business.entity.js';
export enum BillingPeriod {
  MONTHLY = 'MONTHLY',
  ANNUAL = 'ANNUAL',
}
export enum SubscriptionStatus {
  PENDING_BUSINESS_APPROVAL = 'PENDING_BUSINESS_APPROVAL',
  TRIAL_ACTIVE = 'TRIAL_ACTIVE',
  TRIAL_EXPIRED = 'TRIAL_EXPIRED',
  PAYMENT_PENDING = 'PAYMENT_PENDING',
  ACTIVE = 'ACTIVE',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
  EXPIRED = 'EXPIRED',
}
@Entity('subscription_plans')
export class SubscriptionPlan {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ length: 100 }) name!: string;
  @Column({ length: 50, unique: true }) code!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ name: 'billing_period', type: 'enum', enum: BillingPeriod })
  billingPeriod!: BillingPeriod;
  @Column({ type: 'numeric', precision: 18, scale: 2 }) price!: string;
  @Column({
    name: 'monthly_price',
    type: 'numeric',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  monthlyPrice!: string | null;
  @Column({
    name: 'annual_price',
    type: 'numeric',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  annualPrice!: string | null;
  @Column({ name: 'maximum_branches', type: 'integer', nullable: true })
  maximumBranches!: number | null;
  @Column({ name: 'maximum_users', type: 'integer', nullable: true })
  maximumUsers!: number | null;
  @Column({ name: 'trial_days', default: 0 }) trialDays!: number;
  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" }) features!: Record<
    string,
    unknown
  >;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
@Entity('subscriptions')
@Index(['businessId', 'status'])
export class Subscription {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'plan_id', type: 'uuid' }) planId!: string;
  @Column({ name: 'billing_cycle', type: 'enum', enum: BillingPeriod })
  billingCycle!: BillingPeriod;
  @Column({ type: 'enum', enum: SubscriptionStatus })
  status!: SubscriptionStatus;
  @Column({ name: 'starts_at', type: 'timestamptz', nullable: true })
  startsAt!: Date | null;
  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;
  @Column({ name: 'is_trial', default: false }) isTrial!: boolean;
  @Column({ name: 'trial_started_at', type: 'timestamptz', nullable: true })
  trialStartedAt!: Date | null;
  @Column({ name: 'trial_ends_at', type: 'timestamptz', nullable: true })
  trialEndsAt!: Date | null;
  @Column({ name: 'grace_period_ends_at', type: 'timestamptz', nullable: true })
  gracePeriodEndsAt!: Date | null;
  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt!: Date | null;
  @Column({ name: 'cancellation_reason', type: 'text', nullable: true })
  cancellationReason!: string | null;
  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt!: Date | null;
  @Column({ name: 'approved_by', type: 'uuid', nullable: true }) approvedBy!:
    string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @ManyToOne(() => Business)
  @JoinColumn({ name: 'business_id' })
  business!: Business;
  @ManyToOne(() => SubscriptionPlan)
  @JoinColumn({ name: 'plan_id' })
  plan!: SubscriptionPlan;
}
@Entity('subscription_payments')
export class SubscriptionPayment {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'subscription_id', type: 'uuid' }) subscriptionId!: string;
  @Column({ type: 'numeric', precision: 18, scale: 2 }) amount!: string;
  @Column({ name: 'payment_method', length: 50 }) paymentMethod!: string;
  @Column({
    name: 'payment_reference',
    type: 'varchar',
    length: 150,
    nullable: true,
  })
  paymentReference!: string | null;
  @Column({ name: 'paid_at', type: 'timestamptz' }) paidAt!: Date;
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @Column({ name: 'recorded_by', type: 'uuid' }) recordedBy!: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @ManyToOne(() => Subscription)
  @JoinColumn({ name: 'subscription_id' })
  subscription!: Subscription;
  @ManyToOne(() => User) @JoinColumn({ name: 'recorded_by' }) recorder!: User;
}
