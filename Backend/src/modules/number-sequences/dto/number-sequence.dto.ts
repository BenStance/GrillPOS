import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  Matches,
  Length,
  MaxLength,
} from 'class-validator';
import { ResetPeriod } from '../entities/number-sequence.entity.js';
export class NumberSequenceDto {
  @IsOptional() @IsUUID() branchId?: string;
  @IsString() documentType!: string;
  @IsString() @Length(1, 20) prefix!: string;
  @IsOptional() @IsString() @MaxLength(20) suffix?: string;
  @IsOptional() @IsInt() @Min(1) incrementBy?: number;
  @IsOptional() @IsInt() @Min(1) @Max(20) padding?: number;
  @IsOptional() @IsEnum(ResetPeriod) resetPeriod?: ResetPeriod;
  @IsOptional() @Matches(/^[1-9]\d{0,17}$/) nextNumber?: string;
}
export class SequenceStatusDto {
  @IsBoolean() isActive!: boolean;
}
export class NumberSequencePreviewQueryDto {
  @IsString() documentType!: string;
  @IsOptional() @IsUUID() branchId?: string;
}
