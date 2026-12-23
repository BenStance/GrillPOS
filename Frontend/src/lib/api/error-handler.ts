import axios from "axios";
import type { ApiError } from "@/types/api.types";

function messageFrom(value: unknown, fallback: string): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value))
    return value
      .filter((item): item is string => typeof item === "string")
      .join(", ");
  if (value && typeof value === "object" && "message" in value)
    return messageFrom((value as { message?: unknown }).message, fallback);
  return fallback;
}

export function normalizeApiError(error: unknown): ApiError {
  if (!axios.isAxiosError(error))
    return {
      message:
        error instanceof Error ? error.message : "Unexpected application error",
      cause: error,
    };
  const payload = error.response?.data as Record<string, unknown> | undefined;
  const nested = payload?.error;
  const responseMessage = payload?.message;
  return {
    statusCode: error.response?.status,
    message: messageFrom(
      responseMessage,
      messageFrom(nested, error.message || "Request failed"),
    ),
    error: typeof nested === "string" ? nested : undefined,
    path: typeof payload?.path === "string" ? payload.path : undefined,
    requestId: String(error.response?.headers?.["x-request-id"] ?? ""),
    fieldErrors: payload?.fieldErrors as Record<string, string[]> | undefined,
    cause: error,
  };
}
