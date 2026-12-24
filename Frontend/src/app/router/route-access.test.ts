import { describe, expect, it } from "vitest";
import type { AppRoute } from "./routes";
import type { SessionUser } from "@/stores/auth.store";
import { canAccessRoute, getLoginDestination } from "./route-access";

const route = (path: string, permissions: string[], planFeatures: string[] = []): AppRoute =>
  ({ path, protected: true, permissions, planFeatures, showInSidebar: true, requiresBranch: true } as AppRoute);

const cashier: SessionUser = {
  id: "cashier", email: "cashier@example.com", firstName: "Cash", lastName: "User",
  roleCode: "CASHIER", platformRole: "STANDARD_USER",
  permissions: ["dashboard.view", "sales.tabs.view", "products.view"],
  branches: [{ id: "branch", code: "B", name: "Branch", isDefault: true }],
  subscription: { id: "subscription", status: "ACTIVE", businessId: "business", planId: "plan", plan: { id: "plan", code: "STARTER", name: "Starter", features: { dashboard: true, sales_pos: true, products: true } } },
};

describe("business role and subscription routes", () => {
  it("redirects a cashier away from the previous owner's page", () => {
    const routes = [
      { ...route("/dashboard/owner", ["dashboard.view"], ["dashboard"]), dashboardRole: "OWNER" },
      { ...route("/dashboard/cashier", ["dashboard.view"], ["dashboard"]), dashboardRole: "CASHIER" },
      route("/pos", ["sales.tabs.view"], ["sales_pos"]),
    ] as AppRoute[];
    expect(getLoginDestination(cashier, "branch", "/dashboard/owner", routes)).toBe("/dashboard/cashier");
    expect(getLoginDestination(cashier, "branch", "/pos", routes)).toBe("/pos");
    expect(canAccessRoute(route("/products", ["products.view"], ["products"]), cashier, "branch")).toBe(false);
  });

  it("checks subscription features even for the owner and limits station workspaces", () => {
    const owner = { ...cashier, isBusinessOwner: true };
    expect(canAccessRoute(route("/accounting", ["accounting.view"], ["accounting"]), owner, "branch")).toBe(false);
    const bartender = { ...cashier, roleCode: "BARTENDER", permissions: ["fulfilment.tickets.view"] };
    expect(canAccessRoute(route("/fulfilment/kitchen", ["fulfilment.tickets.view"]), bartender, "branch")).toBe(false);
    expect(canAccessRoute(route("/fulfilment/bar", ["fulfilment.tickets.view"]), bartender, "branch")).toBe(true);
  });
});
