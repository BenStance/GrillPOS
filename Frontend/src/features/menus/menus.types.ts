export type MenuBranch = { id: string; code: string; name: string };
export type Menu = {
  id: string;
  businessId: string;
  code: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  branches: MenuBranch[];
};
export type MenuInput = {
  code: string;
  name: string;
  description?: string;
  isDefault?: boolean;
  startsAt?: string;
  endsAt?: string;
};
export type MenuCategory = {
  id: string;
  businessId: string;
  menuId: string;
  code: string;
  name: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};
export type MenuCategoryInput = {
  code: string;
  name: string;
  displayOrder?: number;
};
export type MenuItem = {
  id: string;
  businessId: string;
  menuId: string;
  menuCategoryId: string;
  productId: string;
  preparationStationId: string | null;
  displayName: string;
  description: string | null;
  displayOrder: number;
  isAvailable: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  categoryName: string;
  productName: string;
  productSku: string;
  preparationStationName: string | null;
};
export type MenuItemInput = {
  menuCategoryId: string;
  productId: string;
  preparationStationId?: string;
  displayName: string;
  description?: string;
  displayOrder?: number;
};
export type StationType = "BAR" | "KITCHEN" | "GRILL";
export type PreparationStation = {
  id: string;
  businessId: string;
  branchId: string;
  code: string;
  name: string;
  stationType: StationType;
  stockLocationId: string | null;
  displayOrder: number;
  isActive: boolean;
  branchName: string;
  stockLocationName: string | null;
  createdAt: string;
  updatedAt: string;
};
export type StationInput = {
  branchId: string;
  code: string;
  name: string;
  stationType: StationType;
  stockLocationId?: string;
  displayOrder?: number;
};
export type Recipe = {
  id: string;
  businessId: string;
  menuId: string;
  menuItemId: string;
  code: string;
  name: string;
  version: number;
  outputQuantity: string;
  notes: string | null;
  isActive: boolean;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  createdAt: string;
  updatedAt: string;
  menuItemName: string;
  ingredientCount: number;
};
export type RecipeInput = {
  code: string;
  name: string;
  version?: number;
  outputQuantity?: number;
  notes?: string;
};
export type RecipeIngredient = {
  id?: string;
  productId: string;
  unitId: string;
  quantity: string | number;
  baseQuantity?: string | number;
  wastagePercentage: string | number;
  stockLocationType?: string | null;
  productName?: string;
  unitName?: string;
  unitSymbol?: string;
};
export type RecipeDetails = Recipe & { ingredients: RecipeIngredient[] };
export type RecipeIngredientsInput = {
  ingredients: Array<{
    productId: string;
    unitId: string;
    quantity: number;
    wastagePercentage?: number;
    stockLocationType?: string;
  }>;
};
export type RecipeCost = {
  recipeId: string;
  totalCost: string | number;
  costPerOutput: string | number;
};
