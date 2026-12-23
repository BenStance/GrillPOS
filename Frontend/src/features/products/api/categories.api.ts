import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type { CategoryInput, ProductCategory } from "../products.types";

export const categoriesApi = {
  list: (options?: ApiRequestOptions) =>
    api.get<ProductCategory[]>("/product-categories", options),
  create: (payload: CategoryInput, options?: ApiRequestOptions) => api.post<ProductCategory>("/product-categories", payload, options),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get<ProductCategory>(`/product-categories/${pathSegment(id)}`, options),
  update: (id: string, payload: CategoryInput, options?: ApiRequestOptions) => api.put<ProductCategory>(`/product-categories/${pathSegment(id)}`, payload, options),
  remove: (id: string, options?: ApiRequestOptions) =>
    api.delete(`/product-categories/${pathSegment(id)}`, options),
};
