import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
export class ReportFilterDto {
  @IsOptional()
  @Transform(({ value }) =>
    Array.isArray(value) ? value : String(value).split(','),
  )
  @IsArray()
  @IsUUID('4', { each: true })
  branchIds?: string[];
  @IsOptional() @IsDateString() dateFrom?: string;
  @IsOptional() @IsDateString() dateTo?: string;
  @IsOptional() @IsString() timezone?: string;
  @IsOptional()
  @IsEnum([
    'HOUR',
    'DAY',
    'WEEK',
    'MONTH',
    'BRANCH',
    'PRODUCT',
    'CATEGORY',
    'PAYMENT_METHOD',
    'USER',
    'SUPPLIER',
  ])
  groupBy?: string;
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize = 20;
  @IsOptional() @IsEnum(['ASC', 'DESC']) sortDirection?: 'ASC' | 'DESC';
}
