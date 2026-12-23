import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
export enum MfaChallengeType {
  LOGIN = 'LOGIN',
  EMAIL_VERIFICATION = 'EMAIL_VERIFICATION',
}
@Entity('mfa_challenges')
@Index(['userId', 'createdAt'])
export class MfaChallenge {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId!: string;
  @Column({ name: 'challenge_type', type: 'enum', enum: MfaChallengeType })
  challengeType!: MfaChallengeType;
  @Column({ name: 'otp_hash', type: 'text', select: false }) otpHash!: string;
  @Column({ name: 'expires_at', type: 'timestamptz' }) expiresAt!: Date;
  @Column({ default: 0 }) attempts!: number;
  @Column({ name: 'maximum_attempts', default: 5 }) maximumAttempts!: number;
  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt!: Date | null;
  @Column({ name: 'invalidated_at', type: 'timestamptz', nullable: true })
  invalidatedAt!: Date | null;
  @Column({
    name: 'requested_ip',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  requestedIp!: string | null;
  @Column({ name: 'user_agent', type: 'text', nullable: true }) userAgent!:
    string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
@Entity('refresh_tokens')
@Index(['tokenFamilyId'])
@Index(['lookupHash'], { unique: true })
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId!: string;
  @Column({ name: 'token_family_id', type: 'uuid' }) tokenFamilyId!: string;
  @Column({ name: 'lookup_hash', length: 64, select: false })
  lookupHash!: string;
  @Column({ name: 'token_hash', type: 'text', select: false })
  tokenHash!: string;
  @Column({ name: 'expires_at', type: 'timestamptz' }) expiresAt!: Date;
  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;
  @Column({ name: 'replaced_by_token_id', type: 'uuid', nullable: true })
  replacedByTokenId!: string | null;
  @Column({ name: 'created_ip', type: 'varchar', length: 100, nullable: true })
  createdIp!: string | null;
  @Column({ name: 'user_agent', type: 'text', nullable: true }) userAgent!:
    string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
abstract class OneTimeToken {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId!: string;
  @Index({ unique: true })
  @Column({ name: 'token_hash', length: 64 })
  tokenHash!: string;
  @Column({ name: 'expires_at', type: 'timestamptz' }) expiresAt!: Date;
  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt!: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
@Entity('password_reset_tokens')
export class PasswordResetToken extends OneTimeToken {
  @Column({
    name: 'requested_ip',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  requestedIp!: string | null;
}
@Entity('account_activation_tokens')
export class AccountActivationToken extends OneTimeToken {}
