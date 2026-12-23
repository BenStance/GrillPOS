import { api, client, pathSegment } from "@/lib/api/client";
import type { ApiQuery, ApiRequestOptions } from "@/types/api.types";
import type { PriceList, PriceListInput, Product, ProductFilters, ProductInput, ProductListResult, ProductPrice, ProductPriceInput } from "../products.types";

export const productsApi = {
  listPriceLists: (options?: ApiRequestOptions) => api.get<PriceList[]>("/price-lists", options),
  createPriceList: (payload: PriceListInput, options?: ApiRequestOptions) => api.post<PriceList>("/price-lists", payload, options),
  updatePriceList: (
    id: string,
    payload: PriceListInput,
    options?: ApiRequestOptions,
  ) => api.put<PriceList>(`/price-lists/${pathSegment(id)}`, payload, options),
  listPrices: (productId: string, options?: ApiRequestOptions) =>
    api.get<ProductPrice[]>(`/products/${pathSegment(productId)}/prices`, options),
  createPrice: (
    productId: string,
    payload: ProductPriceInput,
    options?: ApiRequestOptions,
  ) => api.post<ProductPrice>(`/products/${pathSegment(productId)}/prices`, payload, options),
  updatePrice: (
    productId: string,
    id: string,
    payload: ProductPriceInput,
    options?: ApiRequestOptions,
  ) =>
    api.put<ProductPrice>(
      `/products/${pathSegment(productId)}/prices/${pathSegment(id)}`,
      payload,
      options,
    ),
  getEffectivePrice: (productId: string, options?: ApiRequestOptions) =>
    api.get(`/products/${pathSegment(productId)}/effective-price`, options),
  create: (payload: ProductInput, options?: ApiRequestOptions) => api.post<Product>("/products", payload, options),
  list: (filters: ProductFilters = {}, options?: ApiRequestOptions) => api.get<ProductListResult>("/products", { ...options, query: filters as ApiQuery }),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get<Product>(`/products/${pathSegment(id)}`, options),
  update: (id: string, payload: Partial<ProductInput>, options?: ApiRequestOptions) => api.patch<Product>(`/products/${pathSegment(id)}`, payload, options),
  uploadImage: (id: string, image: File, options?: ApiRequestOptions) => { const body = new FormData(); body.append("image", image); return api.postForm<Product>(`/products/${pathSegment(id)}/image`, body, options); },
  imageBlob: (id: string, signal?: AbortSignal) => client.get<Blob>(`/products/${pathSegment(id)}/image`, { responseType: "blob", signal }).then((response) => response.data),
};
