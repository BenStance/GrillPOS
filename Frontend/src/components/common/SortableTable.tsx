import {
  Children,
  Fragment,
  cloneElement,
  isValidElement,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactElement,
  type ReactNode,
} from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

type ElementProps = {
  children?: ReactNode;
  className?: string;
  colSpan?: number;
  rowSpan?: number;
  "data-sortable"?: string;
  "data-sort-row"?: string;
  "aria-sort"?: "ascending" | "descending" | "none";
};
type Sort = { column: number; direction: "ascending" | "descending" };
type Value = string | number;
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Interpret the displayed value instead of sorting currency and dates as text. */
export function tableSortValue(text: string): Value {
  const value = text.trim().split(/\r?\n/)[0].trim();
  if (!value || /^[—–-]+$/.test(value)) return "";
  const number = value.replace(/\s/g, "").replace(/,/g, "");
  const numeric = number.match(/^\(?([+-]?(?:\d+(?:\.\d+)?|\.\d+))\)?%?$/);
  const currency = number.match(/^(?:[A-Z]{3}|[£€$])([+-]?\d+(?:\.\d+)?)$|^([+-]?\d+(?:\.\d+)?)(?:[A-Z]{3}|[£€$])$/);
  if (numeric) return Number(numeric[1]) * (value.startsWith("(") ? -1 : 1);
  if (currency) return Number(currency[1] ?? currency[2]);
  const date = value.match(/^\d{4}-\d{2}-\d{2}(?:[T ].*)?$|^(?:\d{1,2}\s+[A-Za-z]{3,9}|[A-Za-z]{3,9}\s+\d{1,2}),?\s+\d{4}(?:[, ].*)?$/);
  if (date && Number.isFinite(Date.parse(value))) return Date.parse(value);
  const dayFirst = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(.*))?$/);
  if (dayFirst) {
    const [, first, second, year, time] = dayFirst;
    const monthFirst = Number(second) > 12 || (Number(first) <= 12 && /^en-US/i.test(navigator.language));
    const day = monthFirst ? second : first;
    const month = monthFirst ? first : second;
    const parsed = Date.parse(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}${time ? ` ${time}` : ""}`);
    if (Number.isFinite(parsed)) return parsed;
  }
  const duration = value.match(/^(?:(\d+)\s*h\s*)?(\d+)\s*m(?:in)?$/i);
  if (duration) return Number(duration[1] ?? 0) * 60 + Number(duration[2]);
  return value;
}

function compare(left: Value, right: Value, direction: Sort["direction"]) {
  if (left === "" || right === "") return left === right ? 0 : left === "" ? 1 : -1;
  const result = typeof left === "number" && typeof right === "number"
    ? left - right
    : collator.compare(String(left), String(right));
  return direction === "ascending" ? result : -result;
}

function elements(children: ReactNode): ReactElement<ElementProps>[] {
  return Children.toArray(children).filter(isValidElement) as ReactElement<ElementProps>[];
}

function flattenRows(children: ReactNode, prefix: string): ReactElement<ElementProps>[] {
  return elements(children).flatMap((row, index) => {
    const key = `${prefix}/${row.key ?? index}`;
    return row.type === Fragment
      ? flattenRows(row.props.children, key)
      : [cloneElement(row, { key, "data-sort-row": key })];
  });
}

function labelOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  return Children.toArray(node).map((child) => isValidElement<ElementProps>(child) ? labelOf(child.props.children) : typeof child === "string" ? child : "").join(" ").trim();
}

/** Sorts keyed React rows, leaving summary and section rows in their original positions. */
export function SortableTable({ children, ...props }: ComponentPropsWithoutRef<"table">) {
  const table = useRef<HTMLTableElement>(null);
  const [sort, setSort] = useState<Sort | null>(null);
  const [values, setValues] = useState<Record<string, Value>>({});

  const readValues = (column: number) => {
    const result: Record<string, Value> = {};
    for (const body of Array.from(table.current?.tBodies ?? [])) {
      for (const row of Array.from(body.rows)) {
        const key = row.dataset.sortRow;
        if (!key || Array.from(row.cells).some((cell) => cell.colSpan > 1 || cell.rowSpan > 1)) continue;
        const cell = row.cells[column];
        if (!cell) continue;
        const input = cell.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input:not([type=checkbox]), select, textarea");
        result[key] = tableSortValue(input?.value ?? cell.dataset.sortValue ?? cell.innerText ?? cell.textContent ?? "");
      }
    }
    return result;
  };

  useLayoutEffect(() => {
    if (!sort) return;
    const next = readValues(sort.column);
    if (Object.keys(next).length !== Object.keys(values).length || Object.keys(next).some((key) => next[key] !== values[key])) {
      setValues(next);
    }
  });

  function changeSort(column: number) {
    setValues(readValues(column));
    setSort((previous) => ({ column, direction: previous?.column === column && previous.direction === "ascending" ? "descending" : "ascending" }));
  }

  function renderBody(body: ReactElement<ElementProps>, index: number) {
    const rows = flattenRows(body.props.children, `body-${index}`);
    if (!sort) return cloneElement(body, {}, rows);
    const sorted: ReactElement<ElementProps>[] = [];
    let group: ReactElement<ElementProps>[] = [];
    const flush = () => {
      group.sort((a, b) => compare(values[String(a.key)] ?? "", values[String(b.key)] ?? "", sort.direction));
      sorted.push(...group);
      group = [];
    };
    for (const row of rows) {
      if (String(row.key) in values) group.push(row);
      else { flush(); sorted.push(row); }
    }
    flush();
    return cloneElement(body, {}, sorted);
  }

  function renderHeader(head: ReactElement<ElementProps>) {
    return cloneElement(head, {}, elements(head.props.children).map((row) => {
      let column = 0;
      return cloneElement(row, {}, elements(row.props.children).map((cell) => {
        const index = column;
        column += cell.props.colSpan ?? 1;
        const label = labelOf(cell.props.children);
        if (cell.type !== "th" || !label || /^(actions?|ledger|操作)$/i.test(label) || cell.props.colSpan || cell.props.rowSpan || cell.props["data-sortable"] === "false") return cell;
        const active = sort?.column === index;
        const Icon = !active ? ArrowUpDown : sort.direction === "ascending" ? ArrowUp : ArrowDown;
        return cloneElement(cell, { "aria-sort": active ? sort.direction : "none" }, (
          <button type="button" onClick={() => changeSort(index)} aria-label={`Sort by ${label}`} title={`Sort by ${label}`} className={`inline-flex max-w-full items-center gap-1.5 text-inherit font-inherit hover:text-primary focus-visible:outline-2 focus-visible:outline-primary ${cell.props.className?.includes("text-right") ? "justify-end" : ""}`}>
            {cell.props.children}<Icon aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 ${active ? "text-primary" : "opacity-45"}`} />
          </button>
        ));
      }));
    }));
  }

  return (
    <table ref={table} {...props}>
      {Children.map(children, (child, index) => {
        if (!isValidElement<ElementProps>(child)) return child;
        if (child.type === "thead") return renderHeader(child);
        if (child.type === "tbody") return renderBody(child, index);
        return child;
      })}
    </table>
  );
}
