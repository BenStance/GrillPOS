export type SupplierInput = {
  code: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  tin?: string;
  vrn?: string;
  address?: string;
  city?: string;
  region?: string;
  paymentTermsDays?: number;
  creditLimit?: number;
  notes?: string;
};
export type Supplier = SupplierInput & {
  id: string;
  isActive: boolean;
  is_active?: boolean;
  createdAt?: string;
  created_at?: string;
};
export type SupplierFilters = {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
};
export type SupplierPage = {
  data: Supplier[];
  total: number;
  page: number;
  limit: number;
};
export type SupplierProductInput = {
  productId: string;
  purchaseUnitId: string;
  supplierProductCode?: string;
  latestUnitCost?: number;
  minimumOrderQuantity?: number;
  leadTimeDays?: number;
  isPreferred?: boolean;
};
export type SupplierProduct = {
  id: string;
  supplier_id: string;
  product_id: string;
  purchase_unit_id: string;
  product_name?: string;
  unit_name?: string;
  unit_symbol?: string;
  supplier_product_code?: string;
  latest_unit_cost?: string;
  minimum_order_quantity?: string;
  lead_time_days?: number;
  is_preferred: boolean;
  is_active: boolean;
};
