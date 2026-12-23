import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type { UnitConversion, UnitConversionInput, UnitInput, UnitOfMeasure } from "../products.types";

export const unitsApi = {
  list: (options?: ApiRequestOptions) => api.get<UnitOfMeasure[]>("/units-of-measure", options),
  create: (payload: UnitInput, options?: ApiRequestOptions) => api.post<UnitOfMeasure>("/units-of-measure", payload, options),
  update: (id: string, payload: UnitInput, options?: ApiRequestOptions) => api.put<UnitOfMeasure>(`/units-of-measure/${pathSegment(id)}`, payload, options),
  listConversions: (productId: string, options?: ApiRequestOptions) =>
    api.get<UnitConversion[]>(`/products/${pathSegment(productId)}/unit-conversions`, options),
  createConversion: (
    productId: string,
    payload: UnitConversionInput,
    options?: ApiRequestOptions,
  ) =>
    api.post<UnitConversion>(
      `/products/${pathSegment(productId)}/unit-conversions`,
      payload,
      options,
    ),
  updateConversion: (
    productId: string,
    id: string,
    payload: UnitConversionInput,
    options?: ApiRequestOptions,
  ) => api.put<UnitConversion>(
    `/products/${pathSegment(productId)}/unit-conversions/${pathSegment(id)}`,
    payload,
    options,
  ),
  deleteConversion: (productId: string, id: string, options?: ApiRequestOptions) =>
    api.delete<UnitConversion>(
      `/products/${pathSegment(productId)}/unit-conversions/${pathSegment(id)}`,
      options,
    ),
};
