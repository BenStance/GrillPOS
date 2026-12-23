export const number = (value: unknown) => Number(value ?? 0);
export const quantity = (value: unknown) =>
  number(value).toLocaleString(undefined, { maximumFractionDigits: 3 });
export const percent = (value: unknown) =>
  `${number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}%`;
export const date = (value: unknown) =>
  value
    ? new Intl.DateTimeFormat("en-TZ", { dateStyle: "medium" }).format(
        new Date(String(value)),
      )
    : "—";
export const dateTime = (value: unknown) =>
  value
    ? new Intl.DateTimeFormat("en-TZ", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(String(value)))
    : "—";
export const text = (value: unknown) =>
  String(value ?? "—").replaceAll("_", " ");
