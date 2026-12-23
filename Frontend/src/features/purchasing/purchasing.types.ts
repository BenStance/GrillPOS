export type PurchasingStatus =
  "DRAFT" | "OPEN" | "PARTIALLY_RECEIVED" | "RECEIVED" | "POSTED" | "CANCELLED";
export type PurchasingFilters = {
  page?: number;
  limit?: number;
  branchId?: string;
  supplierId?: string;
  status?: string;
  search?: string;
};
export type DocumentPage<T> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
};
export type PurchaseLineInput = {
  productId: string;
  unitId: string;
  quantity: number;
  unitCost: number;
  discountAmount?: number;
  taxRate?: number;
  purchaseOrderLineId?: string;
  batchNumber?: string;
  expiryDate?: string;
};
export type PurchaseOrderInput = {
  branchId: string;
  supplierId: string;
  documentNumber: string;
  orderDate: string;
  expectedDate?: string;
  currencyCode: string;
  supplierReference?: string;
  notes?: string;
  lines: PurchaseLineInput[];
};
export type PurchaseOrderUpdateInput = PurchaseOrderInput & {
  expectedUpdatedAt: string;
};
export type PurchaseDocumentLine = {
  id: string;
  product_id: string;
  unit_id: string;
  product_name?: string;
  unit_name?: string;
  ordered_quantity?: string;
  received_quantity?: string;
  received_quantity_value?: string;
  base_quantity: string;
  unit_cost: string;
  discount_amount?: string;
  tax_rate: string;
  tax_amount: string;
  line_total: string;
  batch_number?: string;
  expiry_date?: string;
  purchase_order_line_id?: string;
  goods_receipt_line_id?: string;
  return_quantity?: string;
  quantity?: string;
  description?: string;
};
export type PurchaseOrder = {
  id: string;
  branch_id: string;
  supplier_id: string;
  supplier_name?: string;
  branch_name?: string;
  document_number: string;
  order_date: string;
  expected_date?: string;
  status: PurchasingStatus;
  currency_code: string;
  subtotal: string;
  tax_amount: string;
  total_amount: string;
  supplier_reference?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  lines?: PurchaseDocumentLine[];
};
export type GoodsReceiptInput = {
  branchId: string;
  supplierId: string;
  purchaseOrderId?: string;
  stockLocationId: string;
  documentNumber: string;
  receiptDate: string;
  supplierDeliveryNumber?: string;
  notes?: string;
  lines: PurchaseLineInput[];
};
export type GoodsReceipt = {
  id: string;
  branch_id: string;
  supplier_id: string;
  supplier_name?: string;
  branch_name?: string;
  purchase_order_id?: string;
  stock_location_id: string;
  document_number: string;
  supplier_delivery_number?: string;
  receipt_date: string;
  status: PurchasingStatus;
  notes?: string;
  posted_at?: string;
  created_at: string;
  lines?: PurchaseDocumentLine[];
};
export type SupplierInvoiceLineInput = Omit<
  PurchaseLineInput,
  "purchaseOrderLineId" | "discountAmount" | "batchNumber" | "expiryDate"
> & { goodsReceiptLineId: string };
export type SupplierInvoiceInput = {
  branchId: string;
  supplierId: string;
  purchaseOrderId?: string;
  goodsReceiptId?: string;
  documentNumber: string;
  invoiceDate: string;
  dueDate?: string;
  lines: SupplierInvoiceLineInput[];
};
export type SupplierInvoice = {
  id: string;
  branch_id: string;
  supplier_id: string;
  supplier_name?: string;
  branch_name?: string;
  purchase_order_id?: string;
  goods_receipt_id?: string;
  document_number: string;
  invoice_date: string;
  due_date?: string;
  original_amount: string;
  paid_amount: string;
  credited_amount: string;
  outstanding_amount: string;
  status: PurchasingStatus;
  payment_status: string;
  ap_posting_status: string;
  created_at: string;
  lines?: PurchaseDocumentLine[];
};
export type PurchaseReturnInput = {
  branchId: string;
  supplierId: string;
  goodsReceiptId: string;
  stockLocationId: string;
  documentNumber: string;
  returnDate: string;
  reason: string;
  notes?: string;
  lines: Array<{ goodsReceiptLineId: string; quantity: number }>;
};
export type PurchaseReturn = {
  id: string;
  branch_id: string;
  supplier_id: string;
  supplier_name?: string;
  branch_name?: string;
  goods_receipt_id: string;
  stock_location_id: string;
  document_number: string;
  return_date: string;
  reason: string;
  notes?: string;
  subtotal: string;
  tax_amount: string;
  total_amount: string;
  status: PurchasingStatus;
  posted_at?: string;
  created_at: string;
  lines?: PurchaseDocumentLine[];
};
