/**
 * Creates an RFC 4122 UUID for request IDs, idempotency keys and local UI keys.
 * Authentication tokens and other secrets must always be generated server-side.
 * `randomUUID` is missing in some mobile browsers when the app is served over
 * plain HTTP on a LAN IP, so use Web Crypto random bytes when available.
 */
export function createId(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  if (typeof cryptoApi?.getRandomValues === "function") {
    const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
    return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
  }

  // Final compatibility fallback: these IDs are not secrets (server-issued
  // auth/reset tokens continue to use Node's cryptographic random generator).
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}
