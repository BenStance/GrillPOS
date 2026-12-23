import {
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
export class TaxRateDto {
  @IsOptional() @Matches(/^[A-Za-z0-9_-]+$/) code?: string;
  @IsString() @Length(1, 100) name!: string;
  @Matches(/^\d{1,3}(\.\d{1,4})?$/) rate!: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
  @IsOptional() @IsBoolean() isInclusive?: boolean;
  @IsOptional() @IsDateString() effectiveFrom?: string;
  @IsOptional() @IsDateString() effectiveTo?: string;
}
export class TaxStatusDto {
  @IsBoolean() isActive!: boolean;
}
