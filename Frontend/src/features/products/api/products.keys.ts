export const productKeys = {
  all: ["products"] as const,
  list: (filters?: unknown) => ["products", "list", filters] as const,
  detail: (id?: string) => ["products", "detail", id] as const,
  image: (id?: string, imageUrl?: string | null) => ["products", "image", id, imageUrl] as const,
  categories: ["products", "categories"] as const,
  units: ["products", "units"] as const,
  conversions: (id?: string) => ["products", "conversions", id] as const,
  priceLists: ["products", "price-lists"] as const,
  prices: (id?: string) => ["products", "prices", id] as const,
};
