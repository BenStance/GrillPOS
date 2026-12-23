import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
export class PurchaseLineDto {
  @IsUUID() productId!: string;
  @IsUUID() unitId!: string;
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0.0001) quantity!: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) unitCost!: number;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  discountAmount?: number;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  taxRate?: number;
  @IsOptional() @IsUUID() purchaseOrderLineId?: string;
  @IsOptional() @IsString() batchNumber?: string;
  @IsOptional() @IsDateString() expiryDate?: string;
}
export class CreatePoDto {
  @IsUUID() branchId!: string;
  @IsUUID() supplierId!: string;
  @IsString() documentNumber!: string;
  @IsDateString() orderDate!: string;
  @IsOptional() @IsDateString() expectedDate?: string;
  @IsString() @Length(3, 3) currencyCode!: string;
  @IsOptional() @IsString() supplierReference?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseLineDto)
  lines!: PurchaseLineDto[];
}
export class CreateReceiptDto {
  @IsUUID() branchId!: string;
  @IsUUID() supplierId!: string;
  @IsOptional() @IsUUID() purchaseOrderId?: string;
  @IsUUID() stockLocationId!: string;
  @IsString() documentNumber!: string;
  @IsDateString() receiptDate!: string;
  @IsOptional() @IsString() supplierDeliveryNumber?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseLineDto)
  lines!: PurchaseLineDto[];
}
export class ListDto {
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsUUID() branchId?: string;
  @IsOptional() @IsUUID() supplierId?: string;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() search?: string;
}
export class UpdatePoDto extends CreatePoDto {
  @IsDateString() expectedUpdatedAt!: string;
}
export class SupplierInvoiceLineDto {
  @IsUUID() goodsReceiptLineId!: string;
  @IsUUID() productId!: string;
  @IsUUID() unitId!: string;
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0.0001) quantity!: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) unitCost!: number;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  taxRate?: number;
}
export class CreateSupplierInvoiceDto {
  @IsUUID() branchId!: string;
  @IsUUID() supplierId!: string;
  @IsOptional() @IsUUID() purchaseOrderId?: string;
  @IsOptional() @IsUUID() goodsReceiptId?: string;
  @IsString() documentNumber!: string;
  @IsDateString() invoiceDate!: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupplierInvoiceLineDto)
  lines!: SupplierInvoiceLineDto[];
}
export class ReturnLineDto {
  @IsUUID() goodsReceiptLineId!: string;
  @IsNumber({ maxDecimalPlaces: 4 }) @Min(0.0001) quantity!: number;
}
export class CreatePurchaseReturnDto {
  @IsUUID() branchId!: string;
  @IsUUID() supplierId!: string;
  @IsUUID() goodsReceiptId!: string;
  @IsUUID() stockLocationId!: string;
  @IsString() documentNumber!: string;
  @IsDateString() returnDate!: string;
  @IsString() reason!: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReturnLineDto)
  lines!: ReturnLineDto[];
}
