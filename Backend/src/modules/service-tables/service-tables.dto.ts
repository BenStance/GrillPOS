import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
export class TableQueryDto {
  @IsUUID() branchId!: string;
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
export class TableDto {
  @IsUUID() branchId!: string;
  @IsOptional() @IsString() code?: string;
  @IsString() name!: string;
  @IsOptional() @IsString() section?: string;
  @IsOptional() @IsInt() @Min(1) capacity?: number;
  @IsOptional() @IsInt() displayOrder?: number;
}
export class TableStatusDto {
  @IsEnum(['ACTIVE', 'OUT_OF_SERVICE', 'INACTIVE']) status!:
    'ACTIVE' | 'OUT_OF_SERVICE' | 'INACTIVE';
}
