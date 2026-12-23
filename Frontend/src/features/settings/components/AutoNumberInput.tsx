import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input, type InputProps } from "@/components/ui/Input";
import { settingsApi } from "../api/settings.api";

type Props = Omit<InputProps, "value" | "onChange"> & {
  documentType: string;
  branchId?: string;
  editing?: boolean;
  value: string;
  onValueChange: (value: string) => void;
};

/** A read-only, non-reserving preview. The backend assigns the authoritative number on save. */
export function AutoNumberInput({ documentType, branchId, editing = false, value, onValueChange, helper, ...props }: Props) {
  const previousPreview = useRef<string | null>(null);
  const query = useQuery({
    queryKey: ["number-sequences", "preview", documentType, branchId ?? null],
    queryFn: ({ signal }) => settingsApi.numberSequencePreview(documentType, branchId, { signal }),
    enabled: !editing,
    staleTime: 0,
    refetchOnMount: "always",
    retry: false,
  });
  const automatic = !editing && query.data?.data.configured && !!query.data.data.preview;
  const preview = automatic ? query.data!.data.preview! : null;

  useEffect(() => {
    if (editing || query.isFetching) return;
    if (preview) {
      previousPreview.current = preview;
      if (value !== preview) onValueChange(preview);
    } else if (previousPreview.current && value === previousPreview.current) {
      previousPreview.current = null;
      onValueChange("");
    }
  }, [editing, query.isFetching, preview, value, onValueChange]);

  return <Input
    {...props}
    value={automatic ? preview! : value}
    onChange={(event) => onValueChange(event.target.value)}
    readOnly={!!automatic}
    disabled={props.disabled || (!editing && query.isFetching)}
    helper={!editing && query.isFetching ? "Checking number series…" : automatic ? "Automatic preview — the final number is assigned when you save." : query.isError ? "Could not check the number series; you can enter a code manually." : helper}
  />;
}

/** For documents whose number is generated entirely on the server and is not submitted by the form. */
export function NumberSeriesPreview({ documentType, branchId }: { documentType: string; branchId?: string }) {
  const query = useQuery({
    queryKey: ["number-sequences", "preview", documentType, branchId ?? null],
    queryFn: ({ signal }) => settingsApi.numberSequencePreview(documentType, branchId, { signal }),
    enabled: !!branchId,
    staleTime: 0,
    retry: false,
  });
  return <div className="rounded-lg border border-border bg-surface-secondary/50 px-4 py-3 text-sm">
    <span className="text-muted-foreground">Document number: </span>
    <span className="font-mono font-semibold text-foreground">{!branchId ? "Select a location" : query.data?.data.preview ?? (query.isPending ? "Loading…" : "Assigned on save")}</span>
    <p className="mt-1 text-xs text-muted-foreground">Preview only; the final number is assigned when this document is saved.</p>
  </div>;
}
