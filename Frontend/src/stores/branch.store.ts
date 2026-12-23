import { create } from "zustand";
import { persist } from "zustand/middleware";

type BranchStore = {
  branchId: string | null;
  setBranch: (branchId: string | null) => void;
};

export const useBranchStore = create<BranchStore>()(
  persist(
    (set) => ({
      branchId: null,
      setBranch: (branchId) => set({ branchId }),
    }),
    {
      name: "grillq-workspace-branch",
      partialize: (state) => ({ branchId: state.branchId }),
    },
  ),
);
