import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export enum DashboardPeriod {
  TODAY = 'TODAY',
  THIS_WEEK = 'THIS_WEEK',
  THIS_MONTH = 'THIS_MONTH',
  THIS_YEAR = 'THIS_YEAR',
  CUSTOM = 'CUSTOM',
}

export enum DashboardGroupBy {
  HOUR = 'HOUR',
  DAY = 'DAY',
  WEEK = 'WEEK',
  MONTH = 'MONTH',
  YEAR = 'YEAR',
}

export enum TopItemSort {
  REVENUE = 'REVENUE',
  QUANTITY = 'QUANTITY',
}

export class DashboardFilterDto {
  @ApiPropertyOptional({ enum: DashboardPeriod })
  @IsOptional()
  @IsEnum(DashboardPeriod)
  period?: DashboardPeriod;

  @ApiPropertyOptional({ example: '2026-09-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-09-30T23:59:59.999Z' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiPropertyOptional({ default: 'Africa/Dar_es_Salaam' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}

export class DashboardTrendDto extends DashboardFilterDto {
  @ApiPropertyOptional({ enum: DashboardGroupBy })
  @IsOptional()
  @IsEnum(DashboardGroupBy)
  groupBy?: DashboardGroupBy;
}

export class TopSellingItemsDto extends DashboardFilterDto {
  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 25 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(25)
  limit = 10;

  @ApiPropertyOptional({ enum: TopItemSort, default: TopItemSort.REVENUE })
  @IsOptional()
  @IsEnum(TopItemSort)
  sortBy: TopItemSort = TopItemSort.REVENUE;
}

export class PlatformActivityDto extends DashboardFilterDto {
  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 50 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 10;
}
