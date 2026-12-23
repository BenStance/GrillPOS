export type ReportGroupBy =
  | "HOUR"
  | "DAY"
  | "WEEK"
  | "MONTH"
  | "BRANCH"
  | "PRODUCT"
  | "CATEGORY"
  | "PAYMENT_METHOD"
  | "USER"
  | "SUPPLIER";
export type ReportFilters = {
  dateFrom?: string;
  dateTo?: string;
  timezone?: string;
  groupBy?: ReportGroupBy;
  page?: number;
  pageSize?: number;
  branchIds?: string[];
  sortDirection?: "ASC" | "DESC";
};
export type ReportEnvelope<T> = {
  filters: { branchIds: string[]; dateFrom: string; dateTo: string };
  currency: "TZS";
  timezone: string;
  generatedAt: string;
  data: T;
};
export type SalesSummary = {
  gross_sales: string;
  discounts: string;
  net_sales_before_tax: string;
  tax_amount: string;
  total_sales: string;
  amount_collected: string;
  change_given: string;
  receipt_count: number;
  closed_tab_count: number;
  average_receipt_value: string;
  voided_line_count: number;
  payment_reversals: number;
};
export type SalesPeriod = {
  period: string;
  gross_sales: string;
  discounts: string;
  tax: string;
  total_sales: string;
  receipt_count: number;
  average_receipt_value: string;
};
export type SalesProduct = {
  product_id?: string;
  sku?: string;
  product_name?: string;
  category_id?: string;
  category_name?: string;
  quantity_sold: string;
  gross_sales: string;
  discounts: string;
  tax: string;
  net_sales: string;
  cogs: string;
  gross_profit: string;
  gross_margin_percentage: string;
};
export type SalesPayment = {
  id: string;
  code: string;
  name: string;
  completed_amount: string;
  reversed_amount: string;
  net_amount: string;
  transaction_count: number;
};
export type SalesUser = {
  id: string;
  first_name: string;
  last_name: string;
  orders_handled: number;
  tabs_handled: number;
  sales_value: string;
  discounts_applied: string;
  voids: number;
};
export type PurchaseSummary = {
  purchase_order_count: number;
  ordered_value: string;
  open_orders: number;
  partially_received_orders: number;
  received_orders: number;
  posted_goods_receipt_value: string;
  postedSupplierInvoiceValue: string;
  postedPurchaseReturnValue: string;
  netReceivedPurchaseValue: string;
};
export type PurchaseSupplier = {
  supplier_id: string;
  code: string;
  name: string;
  purchase_order_count: number;
  ordered_amount: string;
  received_amount: string;
};
export type PurchaseProduct = {
  id: string;
  sku: string;
  name: string;
  ordered_quantity: string;
  received_base_quantity: string;
  average_receipt_cost: string;
  total_received_cost: string;
};
export type OutstandingOrder = {
  id: string;
  document_number: string;
  supplier: string;
  branch: string;
  order_date: string;
  expected_date: string | null;
  status: string;
  ordered_quantity: string;
  received_quantity: string;
  outstanding_quantity: string;
  days_overdue: number;
};
export type InventoryValuation = {
  product_id: string;
  sku: string;
  product_name: string;
  branch_id: string;
  branch_name: string;
  stock_location_id: string;
  stock_location: string;
  quantity_on_hand: string;
  reserved_quantity: string;
  available_quantity: string;
  average_unit_cost: string;
  inventory_value: string;
};
export type InventoryMovement = {
  posting_date: string;
  product_id: string;
  sku: string;
  product_name: string;
  stock_location_id: string;
  stock_location: string;
  entry_type: string;
  document_number: string;
  quantity: string;
  unit_cost: string;
  total_cost: string;
  created_by: string;
};
export type LowStock = {
  product_id: string;
  sku: string;
  name: string;
  stock_location_id: string;
  quantity_on_hand: string;
  available_quantity: string;
  effective_minimum_stock: string;
};
export type InventoryConsistency = {
  consistent: boolean;
  differences: Array<{
    product_id: string;
    stock_location_id: string;
    balance_quantity: string;
    ledger_quantity: string;
    difference: string;
  }>;
};
export type ExpenseSummary = {
  total_expenses: string;
  expense_count: number;
  cash_expenses: string;
  non_cash_expenses: string;
  average_expense: string;
  cancelled_expense_count: number;
};
export type ExpenseGroup = {
  category_id?: string;
  category_name?: string;
  branch_id?: string;
  branch_name?: string;
  expense_count: number;
  total_amount: string;
  percentage: string;
};
export type ExpenseDetail = {
  id: string;
  document_number: string;
  expense_date: string;
  category_name: string;
  payment_method: string;
  description: string;
  amount: string;
  status: string;
  payment_reference: string | null;
};
export type ShiftSummary = {
  id: string;
  shift_number: string;
  branch_name: string;
  first_name: string;
  last_name: string;
  status: string;
  opened_at: string;
  closed_at: string | null;
  opening_float: string;
  expected_cash: string | null;
  declared_cash: string | null;
  cash_difference: string | null;
};
export type ShiftPayment = {
  shift_id: string;
  shift_number: string;
  payment_method_id: string;
  name: string;
  expected_amount: string;
  counted_amount: string | null;
  variance_amount: string | null;
  completed_count: number;
  reversed_count: number;
};
export type CashMovement = {
  id: string;
  shift_number: string;
  movement_type: string;
  amount: string;
  reason: string;
  created_at: string;
  first_name: string;
  last_name: string;
};
export type ProfitabilitySummary = {
  gross_sales: string;
  discounts: string;
  net_sales_before_tax: string;
  tax: string;
  costOfGoodsSold: string;
  grossProfit: string;
  grossMarginPercentage: string;
  postedExpenses: string;
  basicOperationalResult: string;
  label: string;
};
export type BranchPerformance = {
  branch_id: string;
  branch_name: string;
  receipt_count: number;
  net_sales_before_tax: string;
  cost_of_goods_sold: string;
  expenses: string;
  gross_profit: string;
  operational_result: string;
};
export type RecipeCostReport = {
  recipe_id: string;
  recipe_code: string;
  recipe_name: string;
  version: number;
  menu_item: string;
  output_quantity: string;
  output_unit: string;
  output_unit_symbol: string;
  ingredient_cost: string;
  ingredient_count: number;
  missing_cost_count: number;
  cost_per_output: string | null;
  selling_price: string | null;
  tax_inclusive: boolean | null;
  estimated_gross_profit: string | null;
  estimated_margin_percentage: string | null;
};
export type WastageRow = {
  id: string;
  document_number: string;
  transaction_date: string;
  consumption_type: string;
  status: string;
  approval_status: string;
  total_quantity: string;
  total_cost: string;
  branch_name: string;
  stock_location: string;
  reason_name: string;
  first_name: string;
  last_name: string;
};
export type AdvancedInventory = {
  stock_location_id: string;
  stock_location: string;
  products: number;
  quantity: string;
};
