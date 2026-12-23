export type ShiftStatus = "OPEN" | "CLOSING" | "CLOSED";
export type CashMovementType = "CASH_IN" | "CASH_OUT" | "CASH_DROP";

export type ShiftPaymentSummary = {
  payment_method_id: string;
  code: string;
  name: string;
  expected_amount: number | string;
  counted_amount?: number | string | null;
  variance_amount?: number | string | null;
};

export type CashierShift = {
  id: string;
  branch_id: string;
  user_id: string;
  shift_number: string;
  status: ShiftStatus;
  opening_float: number | string;
  opened_at: string;
  closed_at?: string | null;
  expected_cash?: number | string;
  counted_cash?: number | string | null;
  cash_variance?: number | string | null;
  total_sales?: number | string;
  total_expenses?: number | string;
  total_cash_drops?: number | string;
  closing_notes?: string | null;
  branch_name?: string;
  cashier_name?: string;
  cashier_first_name?: string;
  cashier_last_name?: string;
  totalSales?: number | string;
  cashSales?: number | string;
  cashIn?: number | string;
  cashOut?: number | string;
  cashDrops?: number | string;
  expectedCash?: number | string;
  paymentSummaries?: ShiftPaymentSummary[];
};

export type CashMovement = {
  id: string;
  movement_type: CashMovementType;
  amount: number | string;
  reason: string;
  created_by?: string;
  recorded_by_name?: string;
  created_at: string;
};

export type ShiftPayment = {
  id: string;
  received_at: string;
  amount: number | string;
  tendered_amount: number | string | null;
  change_amount: number | string;
  status: string;
  payment_reference: string | null;
  payment_method_code: string;
  payment_method_name: string;
  tab_number: string;
  received_by_name: string;
};

export type ShiftPaymentHistory = {
  items: ShiftPayment[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type ShiftClosingPreview = {
  shift: CashierShift;
  totalSales: number | string;
  cashSales: number | string;
  totalExpenses: number | string;
  cashIn: number | string;
  cashOut: number | string;
  cashDrops: number | string;
  expectedCash: number | string;
  paymentSummaries: ShiftPaymentSummary[];
};
