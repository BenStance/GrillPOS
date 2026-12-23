export type ApiPrimitive = string | number | boolean | null | undefined;
export type ApiQueryValue = ApiPrimitive | ApiPrimitive[];
export type ApiQuery = Record<string, ApiQueryValue>;
export type ApiMeta = {
  page?: number;
  pageSize?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  [key: string]: unknown;
};
export type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
  meta?: ApiMeta | null;
};
export type PaginatedResponse<T> = ApiResponse<T[]>;
export type ApiRequestOptions = {
  signal?: AbortSignal;
  query?: ApiQuery;
  idempotencyKey?: string;
};
export type ApiError = {
  statusCode?: number;
  message: string;
  error?: string;
  path?: string;
  requestId?: string;
  fieldErrors?: Record<string, string[]>;
  cause?: unknown;
};
