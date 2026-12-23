export const menuKeys = {
  all: ["menus"] as const,
  list: ["menus", "list"] as const,
  detail: (id?: string) => ["menus", "detail", id] as const,
  categories: (menuId?: string) => ["menus", menuId, "categories"] as const,
  items: (menuId?: string) => ["menus", menuId, "items"] as const,
  item: (id?: string) => ["menu-items", id] as const,
  stations: ["preparation-stations"] as const,
  station: (id?: string) => ["preparation-stations", id] as const,
  recipes: (itemId?: string) => ["recipes", "item", itemId] as const,
  recipe: (id?: string) => ["recipes", id] as const,
  recipeCost: (id?: string) => ["recipes", id, "cost"] as const,
};
