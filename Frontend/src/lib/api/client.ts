import { createId } from "@/lib/random-id";
import axios, { type AxiosRequestConfig } from "axios";
import { environment } from "@/app/config/environment";
import type { ApiRequestOptions, ApiResponse } from "@/types/api.types";
import { normalizeApiError } from "./error-handler";
import { tokenManager } from "./token-manager";

type TokenPayload = { accessToken: string; refreshToken?: string };
type RetryConfig = AxiosRequestConfig & { _grillqRetried?: boolean };

export const client = axios.create({
  baseURL: environment.apiBaseUrl,
  timeout: environment.requestTimeoutMs,
  withCredentials: true,
  headers: { Accept: "application/json", "Content-Type": "application/json" },
});
let refreshPromise: Promise<string> | null = null;

client.interceptors.request.use((config) => {
  const token = tokenManager.getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers["Accept-Language"] =
    localStorage.getItem("grillq:language") ?? "en";
  config.headers["X-Request-ID"] = createId();
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (rawError: unknown) => {
    if (!axios.isAxiosError(rawError))
      return Promise.reject(normalizeApiError(rawError));
    const original = rawError.config as RetryConfig | undefined;
    const refreshToken = tokenManager.getRefreshToken();
    const isAuthRequest = original?.url?.startsWith("/auth/") === true;
    if (
      rawError.response?.status === 401 &&
      original &&
      !original._grillqRetried &&
      !isAuthRequest &&
      refreshToken
    ) {
      original._grillqRetried = true;
      refreshPromise ??= axios
        .post<ApiResponse<TokenPayload>>(
          `${environment.apiBaseUrl}/auth/refresh`,
          { refreshToken },
          {
            timeout: environment.requestTimeoutMs,
            withCredentials: true,
            headers: {
              Accept: "application/json",
              "Content-Type": "application/json",
            },
          },
        )
        .then(({ data }) => {
          tokenManager.setTokens(data.data.accessToken, data.data.refreshToken);
          return data.data.accessToken;
        })
        .finally(() => {
          refreshPromise = null;
        });
      try {
        const accessToken = await refreshPromise;
        original.headers = {
          ...original.headers,
          Authorization: `Bearer ${accessToken}`,
        };
        return client.request(original);
      } catch {
        tokenManager.clear();
      }
    }
    return Promise.reject(normalizeApiError(rawError));
  },
);

export async function request<T>(
  promise: Promise<{ data: ApiResponse<T> }>,
): Promise<ApiResponse<T>> {
  return (await promise).data;
}
function config(options?: ApiRequestOptions): AxiosRequestConfig {
  return {
    signal: options?.signal,
    params: options?.query,
    headers: options?.idempotencyKey
      ? { "Idempotency-Key": options.idempotencyKey }
      : undefined,
  };
}
export const api = {
  get: <T = unknown>(url: string, options?: ApiRequestOptions) =>
    request<T>(client.get(url, config(options))),
  post: <T = unknown>(
    url: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ) => request<T>(client.post(url, body, config(options))),
  put: <T = unknown>(
    url: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ) => request<T>(client.put(url, body, config(options))),
  patch: <T = unknown>(
    url: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ) => request<T>(client.patch(url, body, config(options))),
  delete: <T = unknown>(url: string, options?: ApiRequestOptions) =>
    request<T>(client.delete(url, config(options))),
  postForm: <T = unknown>(
    url: string,
    body: FormData,
    options?: ApiRequestOptions,
  ) =>
    request<T>(
      client.post(url, body, {
        ...config(options),
        headers: { "Content-Type": undefined },
      }),
    ),
};
export const pathSegment = (value: string) => encodeURIComponent(value);
