import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Matches,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { BranchStatus } from '../entities/branch.entity.js';
export class CreateBranchDto {
  @IsOptional() @Matches(/^[A-Za-z0-9_-]+$/) @Length(1, 30) code?: string;
  @IsString() @Length(1, 150) name!: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsEmail() @MaxLength(255) email?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() @MaxLength(100) city?: string;
  @IsOptional() @IsString() @MaxLength(100) region?: string;
  @IsOptional() @IsString() @MaxLength(100) timezone?: string;
  @IsOptional() @IsBoolean() createDefaultLocations?: boolean;
}
export class UpdateBranchDto extends CreateBranchDto {}
export class BranchStatusDto {
  @IsEnum(BranchStatus) status!: BranchStatus;
}
export class BranchQueryDto extends PaginationQueryDto {
  @IsOptional() @IsEnum(BranchStatus) status?: BranchStatus;
}
