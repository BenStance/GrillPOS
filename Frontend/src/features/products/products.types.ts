export type ProductType = "INVENTORY" | "INGREDIENT" | "FINISHED_GOOD" | "SERVICE";
export type ItemNature = "BEVERAGE" | "FOOD" | "MEAT" | "OTHER";
export type CategoryType = "BEVERAGE" | "FOOD" | "MEAT" | "INGREDIENT" | "CONSUMABLE" | "OTHER";
export type UnitType = "COUNT" | "WEIGHT" | "VOLUME";

export type Product = {
  id: string; businessId: string; categoryId: string; baseUnitId: string; taxRateId: string | null;
  sku: string; barcode: string | null; name: string; description: string | null;
  productType: ProductType; itemNature: ItemNature; trackInventory: boolean;
  allowNegativeStock: boolean; minimumStock: string; standardCost: string;
  imageUrl: string | null; isActive: boolean; createdAt: string; updatedAt: string;
};
export type ProductInput = {
  categoryId: string; baseUnitId: string; taxRateId?: string; sku: string; barcode?: string;
  name: string; description?: string; productType: ProductType; itemNature?: ItemNature;
  trackInventory?: boolean; allowNegativeStock?: boolean; minimumStock?: string;
  standardCost?: string; isActive?: boolean;
};
export type ProductFilters = { page?: number; limit?: number; search?: string; categoryId?: string; productType?: ProductType; isActive?: boolean; sortOrder?: "ASC" | "DESC" };
export type ProductListResult = { data: Product[]; meta: { page: number; limit: number; total: number } };
export type ProductCategory = { id: string; parentId: string | null; code: string; name: string; description: string | null; categoryType: CategoryType; displayOrder: number; isActive: boolean };
export type CategoryInput = { code: string; name: string; description?: string; parentId?: string; categoryType: CategoryType; displayOrder?: number };
export type UnitOfMeasure = { id: string; businessId: string | null; code: string; name: string; symbol: string; unitType: UnitType; decimalPrecision: number; isSystemUnit: boolean; isActive: boolean };
export type UnitInput = { code: string; name: string; symbol: string; unitType: UnitType; decimalPrecision?: number };
export type UnitConversion = { id: string; productId: string; fromUnitId: string; toUnitId: string; conversionFactor: string; isPurchaseUnit: boolean; isSalesUnit: boolean; isActive: boolean };
export type UnitConversionInput = { fromUnitId: string; toUnitId: string; conversionFactor: string; isPurchaseUnit?: boolean; isSalesUnit?: boolean };
export type PriceList = { id: string; code: string; name: string; description: string | null; startsAt: string | null; endsAt: string | null; isDefault: boolean; isActive: boolean };
export type PriceListInput = { code: string; name: string; description?: string; startsAt?: string; endsAt?: string; isDefault?: boolean };
export type ProductPrice = { id: string; productId: string; priceListId: string; branchId: string | null; unitId: string; sellingPrice: string; taxInclusive: boolean; startsAt: string | null; endsAt: string | null; isActive: boolean };
export type ProductPriceInput = { priceListId: string; branchId?: string; unitId: string; sellingPrice: string; taxInclusive: boolean; startsAt?: string; endsAt?: string };
