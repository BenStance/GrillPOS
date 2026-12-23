import { create } from "zustand";
import type {
  AuthBranch,
  AuthMembership,
  AuthSubscription,
  AuthUser,
} from "@/features/auth/api/auth.api";
import { tokenManager } from "@/lib/api/token-manager";

export type SessionUser = AuthUser & {
  role?: string | { name?: string; code?: string };
  roleCode?: string;
  roles?: Array<string | { name?: string; code?: string }>;
  permissions?: string[];
  isBusinessOwner?: boolean;
  isActive?: boolean;
  isMfaComplete?: boolean;
  memberships?: AuthMembership[];
  branches?: AuthBranch[];
  subscription?: AuthSubscription | null;
};
export type BusinessContext = { id: string; name?: string };
export type BranchContext = { id: string; name?: string };

export interface AuthStore {
  accessToken: string | null;
  refreshToken: string | null;
  user: SessionUser | null;
  business: BusinessContext | null;
  branch: BranchContext | null;
  isAuthenticated: boolean;
  setAccessToken: (token: string | null) => void;
  setRefreshToken: (token: string | null) => void;
  setUser: (user: SessionUser | null) => void;
  setBusiness: (business: BusinessContext | null) => void;
  setBranch: (branch: BranchContext | null) => void;
  setIsAuthenticated: (value: boolean) => void;
  clearAuth: () => void;
  clear: () => void;
}

const clearedState = () => {
  tokenManager.clear();
  return {
    accessToken: null,
    refreshToken: null,
    user: null,
    business: null,
    branch: null,
    isAuthenticated: false,
  };
};

export const useAuthStore = create<AuthStore>((set) => ({
  accessToken: tokenManager.getAccessToken(),
  refreshToken: tokenManager.getRefreshToken(),
  user: null,
  business: null,
  branch: null,
  isAuthenticated: Boolean(tokenManager.getAccessToken()),
  setAccessToken: (token) => {
    if (token) tokenManager.setAccessToken(token);
    else tokenManager.clear();
    set({ accessToken: token, isAuthenticated: Boolean(token) });
  },
  setRefreshToken: (refreshToken) => {
    tokenManager.setRefreshToken(refreshToken);
    set({ refreshToken });
  },
  setUser: (user) => set({ user }),
  setBusiness: (business) => set({ business }),
  setBranch: (branch) => set({ branch }),
  setIsAuthenticated: (isAuthenticated) => set({ isAuthenticated }),
  clearAuth: () => set(clearedState()),
  clear: () => set(clearedState()),
}));
