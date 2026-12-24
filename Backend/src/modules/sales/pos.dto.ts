import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { OrderLineDto } from './sales.dto.js';

export class PosScopeDto {
  @IsUUID() branchId!: string;
  @IsOptional() @IsUUID() stockLocationId?: string;
}

export class PosMenuQueryDto extends PosScopeDto {
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1)
  page = 1;
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(60)
  limit = 30;
}

export class PosTabsQueryDto extends PosScopeDto {
  @IsOptional()
  @IsEnum(['ACTIVE', 'OPEN', 'PARTIALLY_PAID', 'PAID', 'CLOSED', 'CANCELLED'])
  status?: string;
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1)
  page = 1;
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

export class PosOrdersQueryDto extends PosScopeDto {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() orderType?: string;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1) page = 1;
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1) @Max(100) limit = 20;
}

export class PosBatchLinesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  lines!: OrderLineDto[];
}

export class PosCreateOrderDto extends PosScopeDto {
  @IsUUID() declare stockLocationId: string;
  @IsOptional() @IsUUID() shiftId?: string;
  @IsEnum(['DINE_IN', 'TAKEAWAY', 'DELIVERY', 'BAR_COUNTER'])
  orderType!: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY' | 'BAR_COUNTER';
  @IsOptional() @IsUUID() tableId?: string;
  @IsOptional() @IsUUID() customerGroupId?: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class PosUpdateOrderDto {
  @IsInt() @Min(1) version!: number;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class PosDiscountDto {
  @IsOptional() @IsInt() @Min(1) version?: number;
  @IsEnum(['PERCENTAGE', 'FIXED_AMOUNT']) discountType!: string;
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0) discountValue!: number;
  @IsString() @MaxLength(255) reason!: string;
  @IsOptional() @IsUUID() authorizedBy?: string;
}

export class PosReasonDto {
  @IsString() @MaxLength(500) reason!: string;
}

export class PosPaymentItemDto {
  @IsString() @MaxLength(40) method!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount!: number;
  @IsOptional() @IsString() @MaxLength(150) reference?: string;
}

export class PosPaymentsDto {
  @IsUUID() shiftId!: string;
  @ValidateNested({ each: true })
  @Type(() => PosPaymentItemDto)
  payments!: PosPaymentItemDto[];
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amountTendered?: number;
}
