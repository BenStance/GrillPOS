import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
export class OpenShiftDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) openingFloat!: number;
}
export class ShiftQueryDto {
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsEnum(['OPEN', 'CLOSING', 'CLOSED']) status?: string;
}
export class ShiftPaymentsQueryDto {
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
export class CashMovementDto {
  @IsEnum(['CASH_IN', 'CASH_OUT', 'CASH_DROP']) movementType!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount!: number;
  @IsString() reason!: string;
}
export class PaymentCountDto {
  @IsUUID() paymentMethodId!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) countedAmount!: number;
}
export class CloseShiftDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentCountDto)
  paymentCounts!: PaymentCountDto[];
  @IsOptional() @IsString() closingNotes?: string;
}
