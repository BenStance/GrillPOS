import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CategoryType, UnitType } from '../entities/catalogue.entities.js';
export class CategoryDto {
  @IsOptional() @Matches(/^[A-Za-z0-9_-]+$/) code?: string;
  @IsString() name!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsUUID() parentId?: string;
  @IsEnum(CategoryType) categoryType!: CategoryType;
  @IsOptional() @Type(() => Number) @Min(0) displayOrder?: number;
}
export class UnitDto {
  @IsOptional() @Matches(/^[A-Za-z0-9_-]+$/) code?: string;
  @IsString() name!: string;
  @IsString() symbol!: string;
  @IsEnum(UnitType) unitType!: UnitType;
  @IsOptional() @Type(() => Number) @Min(0) decimalPrecision?: number;
}
export class StatusDto {
  @IsBoolean() isActive!: boolean;
}
export class ConversionDto {
  @IsUUID() fromUnitId!: string;
  @IsUUID() toUnitId!: string;
  @Matches(/^\d+(\.\d{1,6})?$/) conversionFactor!: string;
  @IsOptional() @IsBoolean() isPurchaseUnit?: boolean;
  @IsOptional() @IsBoolean() isSalesUnit?: boolean;
}
export class PriceListDto {
  @IsOptional() @Matches(/^[A-Za-z0-9_-]+$/) code?: string;
  @IsString() name!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() endsAt?: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
}
export class PriceDto {
  @IsUUID() priceListId!: string;
  @IsOptional() @IsUUID() branchId?: string;
  @IsUUID() unitId!: string;
  @Matches(/^\d+(\.\d{1,2})?$/) sellingPrice!: string;
  @IsBoolean() taxInclusive!: boolean;
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() endsAt?: string;
}
