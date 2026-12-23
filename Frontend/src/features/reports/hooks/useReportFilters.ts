import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ReportFilters, ReportGroupBy } from "../reports.types";

function dateOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}
export function useReportFilters(defaultGroupBy: ReportGroupBy = "DAY") {
  const [params, setParams] = useSearchParams();
  const applied = useMemo<ReportFilters>(
    () => ({
      dateFrom: params.get("from") || dateOffset(-30),
      dateTo: params.get("to") || dateOffset(0),
      groupBy: (params.get("groupBy") as ReportGroupBy) || defaultGroupBy,
      page: Math.max(1, Number(params.get("page") || 1)),
      pageSize: 20,
    }),
    [defaultGroupBy, params],
  );
  const [draft, setDraft] = useState(applied);
  const apply = () =>
    setParams({
      from: draft.dateFrom ?? "",
      to: draft.dateTo ?? "",
      groupBy: draft.groupBy ?? defaultGroupBy,
      page: "1",
    });
  const reset = () => {
    const next = {
      dateFrom: dateOffset(-30),
      dateTo: dateOffset(0),
      groupBy: defaultGroupBy,
      page: 1,
      pageSize: 20,
    } satisfies ReportFilters;
    setDraft(next);
    setParams({
      from: next.dateFrom!,
      to: next.dateTo!,
      groupBy: defaultGroupBy,
      page: "1",
    });
  };
  const setPage = (page: number) => {
    const next = new URLSearchParams(params);
    next.set("page", String(page));
    setParams(next);
  };
  return { applied, draft, setDraft, apply, reset, setPage };
}
