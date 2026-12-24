import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export type BeverageConfig = {
  id: string;
  product_id: string;
  product_name: string;
  is_active: boolean;
  control_type: string;
  measurement_method: string;
  default_open_location_id?: string;
};
export type BeverageContainer = {
  id: string;
  product_id: string;
  product_name: string;
  status: string;
  container_reference?: string;
  opened_at: string;
  original_volume_ml: string | number;
  expected_remaining_volume_ml: string | number;
  last_measured_volume_ml: string | number;
  config_method?: string;
};
export type BeverageConsumption = {
  id: string;
  consumed_at: string;
  consumption_type: string;
  expected_volume_ml: string | number;
  actual_volume_ml: string | number;
  cost_amount: string | number;
};
export type BeveragePourSize = {
  id: string;
  product_id: string;
  code: string;
  name: string;
  volume: string | number;
  volume_unit_id: string;
  base_volume_ml: string | number;
  is_active: boolean;
  is_default: boolean;
  menu_item_name?: string | null;
  menu_item_id?: string | null;
};

export const beverageControlApi = {
  stock: (options?: ApiRequestOptions) =>
    api.get<Record<string, any>[]>("/beverage/stock", options),
  measurements: (options?: ApiRequestOptions) =>
    api.get<Record<string, any>[]>("/beverage/measurements", options),
  recordUsage: (id: string, payload: unknown) =>
    api.post(`/beverage/open-containers/${pathSegment(id)}/usage`, payload),
  configs: (options?: ApiRequestOptions) =>
    api.get<BeverageConfig[]>("/beverage-configs", options),
  createConfig: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/beverage-configs", payload, options),
  config: (id: string, options?: ApiRequestOptions) =>
    api.get(`/beverage-configs/${pathSegment(id)}`, options),
  updateConfig: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/beverage-configs/${pathSegment(id)}`, payload, options),
  setConfigStatus: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.patch(`/beverage-configs/${pathSegment(id)}/status`, payload, options),
  pours: (productId: string, options?: ApiRequestOptions) =>
    api.get<BeveragePourSize[]>(
      `/beverage-products/${pathSegment(productId)}/pour-sizes`,
      options,
    ),
  createPour: (
    productId: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.post(
      `/beverage-products/${pathSegment(productId)}/pour-sizes`,
      payload,
      options,
    ),
  editPour: (
    productId: string,
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.put(
      `/beverage-products/${pathSegment(productId)}/pour-sizes/${pathSegment(id)}`,
      payload,
      options,
    ),
  pourStatus: (
    productId: string,
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.patch(
      `/beverage-products/${pathSegment(productId)}/pour-sizes/${pathSegment(id)}/status`,
      payload,
      options,
    ),
  openList: (options?: ApiRequestOptions) =>
    api.get<BeverageContainer[]>("/beverage/open-containers", options),
  open: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/beverage/open-containers", payload, options),
  openOne: (id: string, options?: ApiRequestOptions) =>
    api.get(`/beverage/open-containers/${pathSegment(id)}`, options),
  measure: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(
      `/beverage/open-containers/${pathSegment(id)}/measure`,
      payload,
      options,
    ),
  close: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(
      `/beverage/open-containers/${pathSegment(id)}/close`,
      payload,
      options,
    ),
  consumption: (options?: ApiRequestOptions) =>
    api.get<BeverageConsumption[]>("/beverage/consumption", options),
  expected: (productId: string, options?: ApiRequestOptions) =>
    api.get(
      `/beverage/products/${pathSegment(productId)}/expected-balance`,
      options,
    ),
};
