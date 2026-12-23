export type CustomerGroup = {
  id: string;
  business_id: string;
  code: string;
  name: string;
  description: string | null;
  price_list_id: string | null;
  default_discount_percentage: string | number;
  allow_credit: boolean;
  default_credit_limit: string | number;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type CustomerGroupPayload = {
  code: string;
  name: string;
  description?: string;
  priceListId?: string;
  defaultDiscountPercentage: number;
  allowCredit: boolean;
  defaultCreditLimit: number;
};
