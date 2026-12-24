// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SortableTable } from "./SortableTable";

describe("SortableTable", () => {
  it("sorts currency and text in both directions while preserving section rows", () => {
    const { container } = render(
      <SortableTable>
        <thead><tr><th>Name</th><th>Total</th><th>Actions</th></tr></thead>
        <tbody>
          <tr><td colSpan={3}>Group</td></tr>
          <tr key="a"><td>Apple</td><td>TZS 2,000</td><td><button>Apple action</button></td></tr>
          <tr key="b"><td>Banana</td><td>TZS 900</td><td><button>Banana action</button></td></tr>
          <tr><td colSpan={3}>Subtotal</td></tr>
        </tbody>
      </SortableTable>,
    );
    const names = () => Array.from(container.querySelectorAll<HTMLTableRowElement>("tbody tr")).map(row => row.cells[0].textContent);
    fireEvent.click(screen.getByRole("button", { name: "Sort by Total" }));
    expect(names()).toEqual(["Group", "Banana", "Apple", "Subtotal"]);
    fireEvent.click(screen.getByRole("button", { name: "Sort by Total" }));
    expect(names()).toEqual(["Group", "Apple", "Banana", "Subtotal"]);
    expect(within(container.querySelectorAll<HTMLTableRowElement>("tbody tr")[1] as HTMLElement).getByRole("button").textContent).toBe("Apple action");
    fireEvent.click(screen.getByRole("button", { name: "Sort by Name" }));
    expect(names()).toEqual(["Group", "Apple", "Banana", "Subtotal"]);
  });
});
