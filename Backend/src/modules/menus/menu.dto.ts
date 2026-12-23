import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
export class StationDto {
  @IsUUID() branchId!: string;
  @IsOptional() @IsString() code?: string;
  @IsString() name!: string;
  @IsEnum(['BAR', 'KITCHEN', 'GRILL']) stationType!:
    'BAR' | 'KITCHEN' | 'GRILL';
  @IsOptional() @IsUUID() stockLocationId?: string;
  @IsOptional() @IsInt() displayOrder?: number;
}
export class MenuDto {
  @IsOptional() @IsString() code?: string;
  @IsString() name!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() endsAt?: string;
}
export class BranchesDto {
  @IsArray() @IsUUID('4', { each: true }) branchIds!: string[];
}
export class CategoryDto {
  @IsOptional() @IsString() code?: string;
  @IsString() name!: string;
  @IsOptional() @IsInt() displayOrder?: number;
}
export class MenuItemDto {
  @IsUUID() menuCategoryId!: string;
  @IsUUID() productId!: string;
  @IsOptional() @IsUUID() preparationStationId?: string;
  @IsString() displayName!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() displayOrder?: number;
}
export class RecipeDto {
  @IsOptional() @IsString() code?: string;
  @IsString() name!: string;
  @IsOptional() @IsInt() @Min(1) version?: number;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  outputQuantity?: number;
  @IsOptional() @IsString() notes?: string;
}
export class IngredientDto {
  @IsUUID() productId!: string;
  @IsUUID() unitId!: string;
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0.0001) quantity!: number;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  wastagePercentage?: number;
  @IsOptional() @IsString() stockLocationType?: string;
}
export class IngredientsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IngredientDto)
  ingredients!: IngredientDto[];
}
export class BooleanDto {
  @IsBoolean() value!: boolean;
}
