import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  BillingPeriod,
  SubscriptionStatus,
} from '../entities/subscription.entities.js';
import { PaymentSubmissionStatus } from '../entities/subscription-payment-submission.entity.js';
const MONEY = /^\d+(\.\d{1,2})?$/;
export class PlanDto {
  @IsString() @Length(1, 100) name!: string;
  @Matches(/^[A-Za-z0-9_-]+$/) code!: string;
  @IsOptional() @IsString() description?: string;
  @IsEnum(BillingPeriod) billingPeriod!: BillingPeriod;
  @Matches(MONEY) price!: string;
  @IsOptional() @Matches(MONEY) monthlyPrice?: string;
  @IsOptional() @Matches(MONEY) annualPrice?: string;
  @IsOptional() @IsInt() @Min(1) maximumBranches?: number;
  @IsOptional() @IsInt() @Min(1) maximumUsers?: number;
  @IsOptional() @IsInt() @Min(0) trialDays?: number;
  @IsOptional() @IsObject() features?: Record<string, unknown>;
}
export class PlanStatusDto {
  @IsBoolean() isActive!: boolean;
}
export class CreateSubscriptionDto {
  @IsUUID() planId!: string;
  @IsEnum(SubscriptionStatus) status!: SubscriptionStatus;
  @IsDateString() startsAt!: string;
  @IsOptional() @IsDateString() expiresAt?: string;
}
export class PaymentDto {
  @Matches(MONEY) amount!: string;
  @IsString() paymentMethod!: string;
  @IsOptional() @IsString() paymentReference?: string;
  @IsDateString() paidAt!: string;
  @IsOptional() @IsString() notes?: string;
}
export class RenewDto {
  @IsUUID() planId!: string;
  @IsOptional() payment?: PaymentDto;
}
export class CancelDto {
  @IsString() @Length(1, 1000) reason!: string;
}
export class PaymentSubmissionDto {
  @IsUUID() planId!: string;
  @IsEnum(BillingPeriod) billingCycle!: BillingPeriod;
  @IsString() @Length(2, 150) paymentReference!: string;
  @IsDateString() paymentDate!: string;
}
export class ReviewPaymentDto {
  @IsString() @Length(5, 1000) reason!: string;
}
export class PlatformPaymentQueryDto {
  @IsOptional() @IsEnum(PaymentSubmissionStatus)
  status?: PaymentSubmissionStatus;
  @IsOptional() @IsUUID() businessId?: string;
  @IsOptional() @IsString() @MaxLength(150) search?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 20;
}
export class PlatformTrialQueryDto {
  @IsOptional() @IsUUID() planId?: string;
  @IsOptional() @IsString() @MaxLength(150) search?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(90)
  expiringWithinDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 20;
}
export class PlatformTrialGrantDto {
  @IsUUID() planId!: string;
  @IsEnum(BillingPeriod) billingCycle!: BillingPeriod;
  @IsString() @Length(5, 500) reason!: string;
}
export class EndTrialDto {
  @IsString() @Length(5, 500) reason!: string;
}
export class PlatformBankAccountDto {
  @IsString() @Length(2, 150) bankName!: string;
  @IsString() @Length(2, 150) accountName!: string;
  @IsString() @Length(3, 100) accountNumber!: string;
  @IsOptional() @IsString() @Length(2, 150) branchName?: string;
  @IsOptional() @IsString() @Length(3, 3) currency?: string;
  @IsOptional() @IsString() @Length(2, 500) instructions?: string;
  @IsOptional() @IsInt() @Min(0) displayOrder?: number;
}
export class PlatformBankAccountStatusDto {
  @IsBoolean() isActive!: boolean;
}
