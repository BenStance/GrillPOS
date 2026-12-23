import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import { ItemNature, ProductType } from '../entities/product.entity.js';
export class CreateProductDto {
  @IsUUID() categoryId!: string;
  @IsUUID() baseUnitId!: string;
  @IsOptional() @IsString() @Length(1, 100) sku?: string;
  @IsOptional() @IsString() barcode?: string;
  @IsString() @Length(1, 200) name!: string;
  @IsOptional() @IsString() description?: string;
  @IsEnum(ProductType) productType!: ProductType;
  @IsOptional() @IsEnum(ItemNature) itemNature?: ItemNature;
  @IsOptional() @IsUUID() taxRateId?: string;
  @IsOptional() @IsBoolean() trackInventory?: boolean;
  @IsOptional() @IsBoolean() allowNegativeStock?: boolean;
  @IsOptional() @Matches(/^\d+(\.\d{1,4})?$/) minimumStock?: string;
  @IsOptional() @Matches(/^\d+(\.\d{1,2})?$/) standardCost?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
