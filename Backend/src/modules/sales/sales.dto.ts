import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
export class SalesQueryDto {
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional()
  @IsEnum(['OPEN', 'PARTIALLY_PAID', 'PAID', 'CLOSED', 'CANCELLED'])
  status?: string;
  @IsOptional() @IsUUID() serviceTableId?: string;
  @IsOptional() @IsUUID() waiterId?: string;
}
export class OpenTabDto {
  @IsEnum(['DINE_IN', 'TAKEAWAY']) tabType!: string;
  @IsOptional() @IsUUID() serviceTableId?: string;
  @IsOptional() @IsUUID() customerGroupId?: string;
  @IsOptional() @IsString() tabName?: string;
  @IsOptional() @IsUUID() waiterId?: string;
  @IsOptional() @IsString() notes?: string;
}
export class UpdateTabDto {
  @IsOptional() @IsString() tabName?: string;
  @IsOptional() @IsString() notes?: string;
  @IsInt() @Min(1) version!: number;
}
export class TransferTableDto {
  @IsUUID() targetTableId!: string;
  @IsInt() @Min(1) version!: number;
}
export class TransferWaiterDto {
  @IsUUID() waiterId!: string;
  @IsInt() @Min(1) version!: number;
}
export class OrderDto {
  @IsOptional() @IsString() notes?: string;
}
export class OrderLineDto {
  @IsUUID() menuItemId!: string;
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0.0001) quantity!: number;
  @IsOptional() @IsString() notes?: string;
}
export class UpdateOrderLineDto {
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0.0001) quantity!: number;
  @IsOptional() @IsString() notes?: string;
}
export class VoidDto {
  @IsString() reason!: string;
}
export class DiscountDto {
  @IsEnum(['PERCENTAGE', 'FIXED_AMOUNT']) discountType!: string;
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0) discountValue!: number;
  @IsString() reason!: string;
  @IsOptional() @IsUUID() authorizedBy?: string;
}
export class PaymentDto {
  @IsUUID() paymentMethodId!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount!: number;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  tenderedAmount?: number;
  @IsOptional() @IsString() paymentReference?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
}
export class ReversePaymentDto {
  @IsString() reason!: string;
}
