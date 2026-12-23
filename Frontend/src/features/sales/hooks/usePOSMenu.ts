// /features/sales/hooks/usePOSMenu.ts
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { posApi } from "@/features/sales/api/pos.api";
import { posKeys } from "@/features/sales/api/pos.keys";
import type {
  PosCategory,
  PosMenu,
  PosMenuItem,
  PosScope,
} from "@/features/sales/types/pos.types";
import type { ApiError } from "@/types/api.types";
import { useDebounce } from "@/hooks/useDebounce";

// ============================================================================
// HOOK
// ============================================================================

interface UsePOSMenuOptions {
  scope: PosScope | null;
  /** Initial page size (default 30 as per backend writeup). */
  initialLimit?: number;
  /** Auto-refetch interval for menu prices/availability (default 5 min). */
  refetchInterval?: number | false;
  enabled?: boolean;
}

interface UsePOSMenuResult {
  // ---- Raw query state ----
  data: PosMenu | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: ApiError | null;
  refetch: () => void;

  // ---- Paginated items ----
  categories: PosCategory[];
  items: PosMenuItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };

  // ---- Filter state (controlled by hook) ----
  categoryId: string | null;
  searchTerm: string;
  page: number;
  limit: number;
  setCategoryId: (id: string | null) => void;
  setSearchTerm: (value: string) => void;
  setPage: (page: number) => void;
  setLimit: (limit: number) => void;
  clearFilters: () => void;

  // ---- Convenience ----
  /** Items in the currently selected category (client-side filtered). */
  currentCategoryItems: PosMenuItem[];
  /** True when the menu has no items at all. */
  isEmpty: boolean;
  /** True when a search/category filter returned zero results. */
  hasNoResults: boolean;
}

/**
 * Manages POS menu loading with pagination, category filter, and
 * debounced search. Menu caching is short-lived because prices and
 * stock availability change frequently.
 */
export function usePOSMenu({
  scope,
  initialLimit = 30,
  refetchInterval = 5 * 60_000,
  enabled = true,
}: UsePOSMenuOptions): UsePOSMenuResult {
  // ---- Filter state ----
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(initialLimit);

  const debouncedSearch = useDebounce(searchTerm.trim(), 350);

  // ---- Query ----
  const query = useQuery({
    queryKey: posKeys.menu({
      branchId: scope?.branchId,
      stockLocationId: scope?.stockLocationId,
      categoryId: categoryId ?? undefined,
      search: debouncedSearch || undefined,
      page,
      limit,
    }),
    queryFn: ({ signal }) =>
      posApi.menu(
        {
          branchId: scope!.branchId,
          stockLocationId: scope?.stockLocationId,
          categoryId: categoryId ?? undefined,
          search: debouncedSearch || undefined,
          page,
          limit,
        },
        { signal },
      ),
    enabled: enabled && !!scope?.branchId,
    staleTime: 2 * 60_000,
    refetchInterval,
    placeholderData: (prev) => prev,
  });

  const data = query.data?.data;

  // ---- Filter actions ----
  const handleSetCategory = (id: string | null) => {
    setCategoryId(id);
    setPage(1);
  };

  const handleSetSearch = (value: string) => {
    setSearchTerm(value);
    setPage(1);
  };

  const clearFilters = () => {
    setCategoryId(null);
    setSearchTerm("");
    setPage(1);
  };

  const refetch = useMemo(() => () => query.refetch(), [query]);

  // ---- Derived data ----
  const items = data?.items ?? [];
  const categories = data?.categories ?? [];
  const pagination = data?.pagination ?? {
    page: 1,
    limit,
    total: 0,
    totalPages: 0,
  };

  const currentCategoryItems = useMemo(() => {
    if (!categoryId) return items;
    return items.filter((item) => item.categoryId === categoryId);
  }, [items, categoryId]);

  const isEmpty = !!data && pagination.total === 0;
  const hasNoResults =
    !!data && pagination.total === 0 && (!!debouncedSearch || !!categoryId);

  return {
    data,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: (query.error as ApiError) ?? null,
    refetch,

    categories,
    items,
    pagination,

    categoryId,
    searchTerm,
    page,
    limit,
    setCategoryId: handleSetCategory,
    setSearchTerm: handleSetSearch,
    setPage,
    setLimit,
    clearFilters,

    currentCategoryItems,
    isEmpty,
    hasNoResults,
  };
}