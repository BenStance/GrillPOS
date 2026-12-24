import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  authApi,
  type AuthMembership,
  type AuthUser,
} from "@/features/auth/api/auth.api";
import { tokenManager } from "@/lib/api/token-manager";
import type { ApiError } from "@/types/api.types";
import {
  useAuthStore,
  type BranchContext,
  type BusinessContext,
  type SessionUser,
} from "@/stores/auth.store";

type JwtContext = {
  platformRole?: string | null;
  businessId?: string | null;
  branchId?: string | null;
  membershipId?: string | null;
  isBusinessOwner?: boolean;
  exp?: number;
};

export type SetAuthInput = {
  accessToken: string;
  refreshToken?: string | null;
  user?: AuthUser | SessionUser | null;
  memberships?: AuthMembership[];
  business?: BusinessContext | null;
  branch?: BranchContext | null;
};

export interface AuthContextType {
  accessToken: string | null;
  refreshToken: string | null;
  user: SessionUser | null;
  business: BusinessContext | null;
  branch: BranchContext | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (data: SetAuthInput) => Promise<SessionUser | null>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  selectBusinessBranch: (businessId: string, branchId: string) => Promise<void>;
}

function decodeJwtContext(token: string): JwtContext {
  try {
    const encoded = token.split(".")[1];
    if (!encoded) return {};
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    return JSON.parse(atob(padded)) as JwtContext;
  } catch {
    return {};
  }
}

function resolveContexts(
  claims: JwtContext,
  memberships: AuthMembership[],
): {
  business: BusinessContext | null;
  branch: BranchContext | null;
  membership?: AuthMembership;
} {
  // A freshly issued token may not contain a business context yet. Resolve the
  // first active membership as the user's default workspace instead of
  // treating the authenticated organization user as unauthorized.
  const membership =
    memberships.find((item) => item.businessId === claims.businessId) ??
    memberships[0];
  return {
    business: membership?.businessId
      ? { id: membership.businessId, name: membership.businessName }
      : null,
    branch: claims.branchId
      ? { id: claims.branchId }
      : membership?.defaultBranchId
        ? { id: membership.defaultBranchId }
        : null,
    membership,
  };
}

function applyProfileToStore(
  profile: Awaited<ReturnType<typeof authApi.profile>>["data"],
  accessToken: string,
) {
  if (tokenManager.getAccessToken() !== accessToken) return;
  const claims = decodeJwtContext(accessToken);
  const contexts = resolveContexts(claims, profile.memberships);
  const state = useAuthStore.getState();
  state.setUser({
    ...profile.user,
    ...claims,
    roles: profile.roles,
    roleCode: profile.roles[0]?.code,
    permissions: profile.permissions,
    memberships: profile.memberships,
    branches: profile.branches,
    subscription: profile.subscription,
    isBusinessOwner: claims.isBusinessOwner ?? contexts.membership?.isOwner,
  });
  state.setBusiness(contexts.business);
  state.setBranch(
    profile.currentBranchId
      ? {
          id: profile.currentBranchId,
          name: profile.branches.find(
            (branch) => branch.id === profile.currentBranchId,
          )?.name,
        }
      : contexts.branch,
  );
  state.setIsAuthenticated(true);
}

async function hydrateProfile(accessToken: string) {
  let activeToken = accessToken;
  let profile: Awaited<ReturnType<typeof authApi.profile>>["data"];
  try {
    profile = (await authApi.profile()).data;
  } catch (error) {
    const refreshToken = tokenManager.getRefreshToken();
    if ((error as ApiError)?.statusCode !== 401 || !refreshToken) throw error;

    // The persisted access token can expire while the app is closed. Refresh
    // it before clearing an otherwise valid local session.
    const refreshed = await authApi.refresh({ refreshToken });
    if (tokenManager.getAccessToken() !== activeToken) return;
    activeToken = refreshed.data.accessToken;
    tokenManager.setTokens(activeToken, refreshed.data.refreshToken ?? refreshToken);
    const state = useAuthStore.getState();
    state.setAccessToken(activeToken);
    state.setRefreshToken(refreshed.data.refreshToken ?? refreshToken);
    profile = (await authApi.profile()).data;
  }
  if (tokenManager.getAccessToken() !== activeToken) return;

  // Refresh tokens are user-scoped and can issue an access token without a
  // tenant context. Restore the first active membership and its default branch
  // before permissions, plan features and branch access are evaluated.
  const membership = profile.memberships[0];
  if (
    profile.user.platformRole !== "PLATFORM_ADMIN" &&
    membership &&
    !profile.currentBranchId
  ) {
    const selected = await authApi.selectContext({
      businessId: membership.businessId,
      branchId: membership.defaultBranchId ?? undefined,
    });
    if (tokenManager.getAccessToken() !== activeToken) return;
    activeToken = selected.data.accessToken;
    tokenManager.setAccessToken(activeToken);
    useAuthStore.getState().setAccessToken(activeToken);
    profile = (await authApi.profile()).data;
  }

  applyProfileToStore(profile, activeToken);
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const store = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      const accessToken = tokenManager.getAccessToken();
      const refreshToken = tokenManager.getRefreshToken();

      if (!accessToken) {
        if (active) setIsLoading(false);
        return;
      }

      try {
        store.setAccessToken(accessToken);
        store.setRefreshToken(refreshToken);
        await hydrateProfile(accessToken);
        if (!active) return;
      } catch {
        tokenManager.clear();
        store.clearAuth();
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void initialize();
    return () => {
      active = false;
    };
    // Zustand actions are stable; authentication is initialized once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setAuth = useCallback(async (data: SetAuthInput) => {
    setIsLoading(true);
    const memberships = data.memberships ?? [];
    const claims = decodeJwtContext(data.accessToken);
    const contexts = resolveContexts(claims, memberships);

    tokenManager.setTokens(data.accessToken, data.refreshToken ?? undefined);
    const state = useAuthStore.getState();
    state.setAccessToken(data.accessToken);
    state.setRefreshToken(data.refreshToken ?? null);
    state.setUser(
      data.user
        ? {
            ...data.user,
            ...claims,
            memberships,
            isBusinessOwner:
              claims.isBusinessOwner ?? contexts.membership?.isOwner,
          }
        : null,
    );
    state.setBusiness(data.business ?? contexts.business);
    state.setBranch(data.branch ?? contexts.branch);
    state.setIsAuthenticated(true);

    // Login and MFA responses intentionally contain only session data. Fetch
    // the authoritative permissions, branch assignments and plan features for
    // the newly selected context before protected navigation is evaluated.
    try {
      await hydrateProfile(data.accessToken);
      return useAuthStore.getState().user;
    } catch (error) {
      useAuthStore.getState().clearAuth();
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      const refreshToken = tokenManager.getRefreshToken();
      if (refreshToken) await authApi.logout(refreshToken);
    } catch {
      // An expired server session must not prevent local logout.
    } finally {
      tokenManager.clear();
      useAuthStore.getState().clearAuth();
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const currentRefreshToken = tokenManager.getRefreshToken();
    if (!currentRefreshToken) {
      await logout();
      return;
    }
    try {
      const response = await authApi.refresh({
        refreshToken: currentRefreshToken,
      });
      tokenManager.setTokens(
        response.data.accessToken,
        response.data.refreshToken,
      );
      const state = useAuthStore.getState();
      state.setAccessToken(response.data.accessToken);
      state.setRefreshToken(response.data.refreshToken ?? null);
      await hydrateProfile(response.data.accessToken);
    } catch {
      await logout();
    }
  }, [logout]);

  const selectBusinessBranch = useCallback(
    async (businessId: string, branchId: string) => {
      const response = await authApi.selectContext({ businessId, branchId });
      tokenManager.setAccessToken(response.data.accessToken);
      useAuthStore.getState().setAccessToken(response.data.accessToken);
      await hydrateProfile(response.data.accessToken);
    },
    [],
  );

  const refreshProfile = useCallback(async () => {
    const accessToken = tokenManager.getAccessToken();
    if (accessToken) await hydrateProfile(accessToken);
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({
      accessToken: store.accessToken,
      refreshToken: store.refreshToken,
      user: store.user,
      business: store.business,
      branch: store.branch,
      isAuthenticated: store.isAuthenticated,
      isLoading,
      setAuth,
      logout,
      refreshSession,
      refreshProfile,
      selectBusinessBranch,
    }),
    [
      store.accessToken,
      store.refreshToken,
      store.user,
      store.business,
      store.branch,
      store.isAuthenticated,
      isLoading,
      setAuth,
      logout,
      refreshSession,
      refreshProfile,
      selectBusinessBranch,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuthContext(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context)
    throw new Error("useAuthContext must be used within AuthProvider");
  return context;
}
