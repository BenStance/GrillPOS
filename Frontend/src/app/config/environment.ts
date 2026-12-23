import { z } from "zod";

const schema = z.object({
  apiBaseUrl: z.string().url(),
  requestTimeoutMs: z.number().int().positive(),
  appName: z.string().min(1),
  defaultLanguage: z.enum(["en", "sw"]),
  defaultTheme: z.enum(["light", "dark", "system"]),
  enableApiLogging: z.boolean(),
});

// An explicit VITE_API_BASE_URL is useful when the API is hosted separately.
// Otherwise keep browser requests on the frontend origin and use `/api`.
// Vite forwards that path to Nest during development, so phones only need
// access to the frontend port and never connect to port 3000 directly.
const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const defaultApiBaseUrl =
  typeof window === "undefined"
    ? "http://127.0.0.1:3000/api"
    : `${window.location.origin}/api`;

export const environment = schema.parse({
  apiBaseUrl: (configuredApiBaseUrl || defaultApiBaseUrl).replace(/\/$/, ""),
  requestTimeoutMs: Number(import.meta.env.VITE_REQUEST_TIMEOUT_MS ?? 30_000),
  appName: import.meta.env.VITE_APP_NAME ?? "GrillQ",
  defaultLanguage: import.meta.env.VITE_DEFAULT_LANGUAGE ?? "en",
  defaultTheme: import.meta.env.VITE_DEFAULT_THEME ?? "system",
  enableApiLogging:
    import.meta.env.DEV && import.meta.env.VITE_ENABLE_API_LOGGING === "true",
});
