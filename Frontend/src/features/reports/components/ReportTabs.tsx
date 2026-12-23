export function ReportTabs<T extends string>({
  value,
  onChange,
  tabs,
}: {
  value: T;
  onChange: (value: T) => void;
  tabs: Array<{ value: T; label: string }>;
}) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${value === tab.value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-surface-secondary hover:text-foreground"}`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
