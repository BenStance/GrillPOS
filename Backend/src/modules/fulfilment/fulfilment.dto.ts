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
export class TicketQueryDto {
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsUUID() stationId?: string;
  @IsOptional() @IsEnum(['KITCHEN', 'BAR', 'GRILL']) station?: string;
  @IsOptional()
  @IsEnum([
    'ACTIVE',
    'PENDING',
    'ACCEPTED',
    'PREPARING',
    'READY',
    'COMPLETED',
    'CANCELLED',
  ])
  status?: string;
}
export class TicketLineStatusDto {
  @IsEnum(['PREPARING', 'READY', 'COMPLETED', 'CANCELLED']) status!: string;
}
export class CancelTicketDto {
  @IsString() reason!: string;
}
