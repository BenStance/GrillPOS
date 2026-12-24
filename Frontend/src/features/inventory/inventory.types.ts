export type DocumentStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "DISPATCHED"
  | "RECEIVED"
  | "FULFILLED"
  | "POSTED"
  | "CANCELLED";
export type InventoryMeta = { page: number; limit: number; total: number };
export type InventoryList<T> = { data: T[]; meta: InventoryMeta };
export type InventoryBalance = {
  id: string;
  branch_id: string;
  stock_location_id: string;
  product_id: string;
  quantity_on_hand: string;
  reserved_quantity: string;
  available_quantity: string;
  average_unit_cost: string | null;
  inventory_value: string | null;
  updated_at: string;
};
export type LedgerEntry = {
  id: string;
  branch_id: string;
  stock_location_id: string;
  product_id: string;
  entry_type: string;
  document_type: string;
  document_id: string;
  document_number: string;
  posting_date: string;
  quantity: string;
  unit_cost: string | null;
  total_cost: string | null;
  batch_number?: string | null;
  expiry_date?: string | null;
  created_by: string;
};
export type InventoryLineInput = {
  productId: string;
  unitId: string;
  quantity: number;
};
export type InventoryLine = {
  id: string;
  productId: string;
  unitId: string;
  productName: string;
  sku: string;
  unitName: string;
  unitSymbol: string;
  quantity: string;
  base_quantity?: string;
  requested_quantity?: string;
  expected_quantity?: string;
  counted_quantity?: string | null;
};
export type InventoryDocument = {
  id: string;
  branch_id?: string;
  documentNumber: string;
  document_number?: string;
  status: DocumentStatus;
  createdAt: string;
  updatedAt: string;
  document_date?: string;
  transfer_date?: string;
  count_date?: string;
  request_date?: string;
  reason: string;
  notes?: string | null;
  branchName?: string;
  stockLocationName?: string;
  sourceLocationName?: string;
  destinationLocationName?: string;
  supplyingLocationName?: string;
  requestingLocationName?: string;
  approval_status?: string;
  linked_transfer_id?: string | null;
  version?: number;
  lines?: InventoryLine[];
};
export type DocumentFilters = {
  branchId?: string;
  page?: number;
  limit?: number;
  status?: string;
};
export type BalanceFilters = {
  page?: number;
  limit?: number;
  branchId?: string;
  stockLocationId?: string;
  productId?: string;
};
export type LedgerFilters = BalanceFilters;
export type AdjustmentInput = {
  stockLocationId: string;
  documentDate?: string;
  reason: string;
  notes?: string;
  lines: InventoryLineInput[];
};
export type TransferInput = {
  sourceLocationId: string;
  destinationLocationId: string;
  transferDate?: string;
  notes?: string;
  lines: InventoryLineInput[];
};
export type CountInput = {
  stockLocationId: string;
  countDate?: string;
  notes?: string;
};
export type RequisitionInput = {
  requestingLocationId: string;
  supplyingLocationId: string;
  requiredDate?: string;
  reason: string;
  notes?: string;
  lines: InventoryLineInput[];
};
export type StockLocation = {
  id: string;
  branchId?: string;
  branch_id?: string;
  name: string;
  code?: string;
  status?: string;
};
