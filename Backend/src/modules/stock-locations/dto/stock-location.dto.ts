import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import {
  LocationStatus,
  LocationType,
} from '../entities/stock-location.entity.js';
const CODE = /^[A-Za-z0-9_-]+$/;
export class CreateStockLocationDto {
  @IsOptional() @IsString() @Length(1, 30) @Matches(CODE) code?: string;
  @IsString() @Length(1, 150) name!: string;
  @IsEnum(LocationType) locationType!: LocationType;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
  @IsOptional() @IsBoolean() allowReceiving?: boolean;
  @IsOptional() @IsBoolean() allowSales?: boolean;
  @IsOptional() @IsBoolean() allowNegativeStock?: boolean;
}
export class UpdateStockLocationDto extends CreateStockLocationDto {}
export class LocationStatusDto {
  @IsEnum(LocationStatus) status!: LocationStatus;
}
export class StockLocationQueryDto extends PaginationQueryDto {
  @IsOptional() @IsEnum(LocationType) locationType?: LocationType;
  @IsOptional() @IsEnum(LocationStatus) status?: LocationStatus;
  @IsOptional() @IsBoolean() allowReceiving?: boolean;
  @IsOptional() @IsBoolean() allowSales?: boolean;
}
