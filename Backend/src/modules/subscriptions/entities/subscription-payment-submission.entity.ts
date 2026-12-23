import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BillingPeriod } from './subscription.entities.js';

export enum PaymentSubmissionStatus {
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('subscription_payment_submissions')
@Index(['businessId', 'status'])
@Index(['status', 'submittedAt'])
export class SubscriptionPaymentSubmission {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'subscription_id', type: 'uuid' }) subscriptionId!: string;
  @Column({ name: 'plan_id', type: 'uuid' }) planId!: string;
  @Column({ name: 'billing_cycle', type: 'enum', enum: BillingPeriod })
  billingCycle!: BillingPeriod;
  @Column({ type: 'numeric', precision: 18, scale: 2 }) amount!: string;
  @Column({ length: 3, default: 'TZS' }) currency!: string;
  @Column({ name: 'payment_reference', length: 150 }) paymentReference!: string;
  @Column({ name: 'payment_date', type: 'date' }) paymentDate!: string;
  @Column({ name: 'proof_storage_key', type: 'text' }) proofStorageKey!: string;
  @Column({ name: 'proof_original_name', length: 255 })
  proofOriginalName!: string;
  @Column({ name: 'proof_mime_type', length: 100 }) proofMimeType!: string;
  @Column({ name: 'proof_size', type: 'integer' }) proofSize!: number;
  @Column({
    type: 'enum',
    enum: PaymentSubmissionStatus,
    default: PaymentSubmissionStatus.PENDING_APPROVAL,
  })
  status!: PaymentSubmissionStatus;
  @Column({ name: 'submitted_by', type: 'uuid' }) submittedBy!: string;
  @Column({
    name: 'submitted_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  submittedAt!: Date;
  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true }) reviewedBy!:
    string | null;
  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt!: Date | null;
  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason!: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
