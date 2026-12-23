import { createContext, useContext, useMemo } from "react";
import { useAuthStore } from "@/stores/auth.store";
import { useBranchStore } from "@/stores/branch.store";

type AssignedBranches = NonNullable<
  NonNullable<ReturnType<typeof useAuthStore.getState>["user"]>["branches"]
>;

const EMPTY_BRANCHES: AssignedBranches = [];

type BranchWorkspace = {
  branchId: string | null;
  currentBranch: { id: string; name?: string; currency: string } | null;
  currentStockLocation: null;
  setBranch: (branchId: string | null) => void;
};

const BranchContext = createContext<BranchWorkspace>({
  branchId: null,
  currentBranch: null,
  currentStockLocation: null,
  setBranch: () => undefined,
});

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const selectedBranchId = useBranchStore((state) => state.branchId);
  const setBranch = useBranchStore((state) => state.setBranch);
  const authenticatedBranch = useAuthStore((state) => state.branch);
  // Keep the external-store snapshot referentially stable while the user profile
  // is loading. Returning `[]` from inside the selector creates a new snapshot
  // on every read and causes React's useSyncExternalStore to render forever.
  const assignedBranches = useAuthStore((state) => state.user?.branches);
  const userBranches = assignedBranches ?? EMPTY_BRANCHES;
  const selectedBranchIsAccessible = userBranches.some(
    (item) => item.id === selectedBranchId,
  );
  const branchId = selectedBranchIsAccessible
    ? selectedBranchId
    : authenticatedBranch?.id ?? null;
  const branch = userBranches.find((item) => item.id === branchId);

  const value = useMemo<BranchWorkspace>(
    () => ({
      branchId,
      currentBranch: branchId
        ? { id: branchId, name: branch?.name, currency: "TZS" }
        : null,
      currentStockLocation: null,
      setBranch,
    }),
    [branch?.name, branchId, setBranch],
  );

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export const useBranchContext = () => useContext(BranchContext);
