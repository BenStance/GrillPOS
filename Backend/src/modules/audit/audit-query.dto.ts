import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
export class AuditQueryDto {
  @IsOptional() @IsDateString() dateFrom?: string;
  @IsOptional() @IsDateString() dateTo?: string;
  @IsOptional() @IsUUID() userId?: string;
  @IsOptional() @IsUUID() branchId?: string;
  @IsOptional() @IsString() module?: string;
  @IsOptional() @IsString() action?: string;
  @IsOptional() @IsString() entityType?: string;
  @IsOptional() @IsUUID() entityId?: string;
  @IsOptional() @IsString() entityReference?: string;
  @IsOptional()
  @IsEnum(['SECURITY', 'MASTER_DATA', 'TRANSACTION', 'CONFIGURATION', 'SYSTEM'])
  category?: string;
  @IsOptional() @IsEnum(['SUCCESS', 'FAILURE', 'DENIED']) outcome?: string;
  @IsOptional() @IsEnum(['INFO', 'WARNING', 'CRITICAL']) severity?: string;
  @IsOptional() @IsUUID() requestId?: string;
  @IsOptional() @IsUUID() correlationId?: string;
  @IsOptional() @IsString() search?: string;
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(200) limit = 50;
}
