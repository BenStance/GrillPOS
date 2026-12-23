import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
export class CategoryDto {
  @IsOptional() @IsString() code?: string;
  @IsString() name!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsBoolean() requiresReference?: boolean;
}
export class CategoryStatusDto {
  @IsBoolean() isActive!: boolean;
}
export class ExpenseDto {
  @IsUUID() expenseCategoryId!: string;
  @IsOptional() @IsUUID() cashierShiftId?: string;
  @IsUUID() paymentMethodId!: string;
  @IsDateString() expenseDate!: string;
  @IsString() description!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount!: number;
  @IsOptional() @IsString() paymentReference?: string;
  @IsOptional() @IsString() notes?: string;
}
export class ExpenseQueryDto {
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() status?: string;
}
export class CancelExpenseDto {
  @IsString() reason!: string;
}
