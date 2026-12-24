// @vitest-environment jsdom
import axios, { AxiosError, type AxiosResponse } from "axios";
import { afterEach, expect, it, vi } from "vitest";
import { api, client } from "./client";
import { tokenManager } from "./token-manager";
import { useAuthStore } from "@/stores/auth.store";

const originalAdapter = client.defaults.adapter;

afterEach(() => {
  client.defaults.adapter = originalAdapter;
  useAuthStore.getState().clearAuth();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("restores the selected workspace before retrying expired operational requests", async () => {
  vi.stubGlobal("localStorage", { getItem: () => null });
  const store = useAuthStore.getState();
  store.setAccessToken("expired-context-token");
  store.setRefreshToken("refresh-token");
  store.setBusiness({ id: "business-id" });
  store.setBranch({ id: "branch-id" });

  const post = vi.spyOn(axios, "post");
  post.mockResolvedValueOnce({
    data: { data: { accessToken: "user-token", refreshToken: "rotated-token" } },
  });
  post.mockResolvedValueOnce({ data: { data: { accessToken: "context-token" } } });

  client.defaults.adapter = async (config) => {
    if (config.headers.Authorization !== "Bearer context-token") {
      const response = { status: 401, statusText: "Unauthorized", data: {}, headers: {}, config } as AxiosResponse;
      throw new AxiosError("Expired", "ERR_BAD_REQUEST", config, undefined, response);
    }
    return { status: 200, statusText: "OK", data: { success: true, data: { count: 3 }, meta: null }, headers: {}, config };
  };

  const responses = await Promise.all([
    api.get<{ count: number }>("/notifications/unread-count"),
    api.get<{ count: number }>("/notifications/unread-count"),
  ]);
  expect(responses.map((response) => response.data.count)).toEqual([3, 3]);
  expect(post).toHaveBeenCalledTimes(2);
  expect(post).toHaveBeenNthCalledWith(2, expect.stringContaining("/auth/select-context"), { businessId: "business-id", branchId: "branch-id" }, expect.objectContaining({ headers: { Authorization: "Bearer user-token" } }));
  expect(tokenManager.getAccessToken()).toBe("context-token");
  expect(tokenManager.getRefreshToken()).toBe("rotated-token");
  expect(useAuthStore.getState().accessToken).toBe("context-token");
});
