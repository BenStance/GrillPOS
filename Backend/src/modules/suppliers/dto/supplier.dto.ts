import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
export class SupplierQueryDto {
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() search?: string;
  @IsOptional()
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  isActive?: boolean;
}
export class CreateSupplierDto {
  @IsOptional() @IsString() @Length(1, 50) code?: string;
  @IsString() @Length(1, 200) name!: string;
  @IsOptional() @IsString() contactPerson?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() tin?: string;
  @IsOptional() @IsString() vrn?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() region?: string;
  @IsOptional() @IsInt() @Min(0) paymentTermsDays?: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) creditLimit?: number;
  @IsOptional() @IsString() notes?: string;
}
export class UpdateSupplierDto extends CreateSupplierDto {}
export class StatusDto {
  @IsBoolean() isActive!: boolean;
}
export class SupplierProductDto {
  @IsUUID() productId!: string;
  @IsUUID() purchaseUnitId!: string;
  @IsOptional() @IsString() supplierProductCode?: string;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  latestUnitCost?: number;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  minimumOrderQuantity?: number;
  @IsOptional() @IsInt() @Min(0) leadTimeDays?: number;
  @IsOptional() @IsBoolean() isPreferred?: boolean;
}
