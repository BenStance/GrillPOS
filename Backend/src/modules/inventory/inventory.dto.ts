import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
export class InventoryLineDto {
  @IsUUID() productId!: string;
  @IsUUID() unitId!: string;
  @IsNumber({ maxDecimalPlaces: 4 }) quantity!: number;
}
export class PositiveInventoryLineDto extends InventoryLineDto {
  @Min(0.0001) declare quantity: number;
}
export class AdjustmentDto {
  @IsUUID() stockLocationId!: string;
  @IsString() reason!: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsDateString() documentDate?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InventoryLineDto)
  lines!: InventoryLineDto[];
}
export class TransferDto {
  @IsUUID() sourceLocationId!: string;
  @IsUUID() destinationLocationId!: string;
  @IsOptional() @IsDateString() transferDate?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PositiveInventoryLineDto)
  lines!: PositiveInventoryLineDto[];
}
export class CountDto {
  @IsUUID() stockLocationId!: string;
  @IsOptional() @IsDateString() countDate?: string;
  @IsOptional() @IsString() notes?: string;
}
export class CountLineDto {
  @IsUUID() lineId!: string;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 4 }) @Min(0) countedQuantity!:
    number | null;
  @IsOptional() @IsString() notes?: string;
}
export class CountLinesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CountLineDto)
  lines!: CountLineDto[];
}
export class RequisitionDto {
  @IsUUID() requestingLocationId!: string;
  @IsUUID() supplyingLocationId!: string;
  @IsString() reason!: string;
  @IsOptional() @IsDateString() requiredDate?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PositiveInventoryLineDto)
  lines!: PositiveInventoryLineDto[];
}
