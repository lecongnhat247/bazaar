export const PAGE_SIZES = [12, 24, 48] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export const SORTS = [
  { id: "newest", label: "Newest", sort: "createdAt", direction: "desc" },
  { id: "price-asc", label: "Price: low to high", sort: "price", direction: "asc" },
  { id: "price-desc", label: "Price: high to low", sort: "price", direction: "desc" },
  { id: "name", label: "Name", sort: "name", direction: "asc" },
] as const;

export type SortId = (typeof SORTS)[number]["id"];

const STOCK = ["in", "low", "out"] as const;
type StockLevel = (typeof STOCK)[number];
const PRICE = /^\d+(\.\d{1,2})?$/;
const SHOP_KEYS = ["q", "category", "min", "max", "brand", "rating", "stock", "sale", "sort", "page", "size"];

export type ShopQuery = {
  query: string;
  categoryId: string;
  minPrice: string;
  maxPrice: string;
  brands: string[];
  minRating: "" | "3" | "4";
  availability: StockLevel[];
  discounted: boolean;
  sortId: SortId;
  page: number;
  pageSize: PageSize;
};

export const DEFAULT_SHOP: ShopQuery = {
  query: "",
  categoryId: "",
  minPrice: "",
  maxPrice: "",
  brands: [],
  minRating: "",
  availability: [],
  discounted: false,
  sortId: "newest",
  page: 0,
  pageSize: 12,
};

export function hasShopParams(params: URLSearchParams): boolean {
  return SHOP_KEYS.some((key) => params.has(key));
}

export function parseShopQuery(params: URLSearchParams): ShopQuery {
  const rating = params.get("rating");
  const sort = params.get("sort");
  const size = Number(params.get("size"));
  const page = Number(params.get("page"));
  const minPrice = params.get("min") ?? "";
  const maxPrice = params.get("max") ?? "";
  const brands = params.getAll("brand")
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= 80)
    .slice(0, 20);
  const availability = [...new Set(params.getAll("stock")
    .filter((item): item is StockLevel => STOCK.includes(item as StockLevel)))];
  return {
    query: (params.get("q") ?? "").trim().slice(0, 80),
    categoryId: (params.get("category") ?? "").trim(),
    minPrice: PRICE.test(minPrice) ? minPrice : "",
    maxPrice: PRICE.test(maxPrice) ? maxPrice : "",
    brands,
    minRating: rating === "3" || rating === "4" ? rating : "",
    availability,
    discounted: params.get("sale") === "1",
    sortId: SORTS.some((item) => item.id === sort) ? sort as SortId : "newest",
    page: Number.isInteger(page) && page > 0 ? page - 1 : 0,
    pageSize: PAGE_SIZES.includes(size as PageSize) ? size as PageSize : 12,
  };
}

export function writeShopQuery(current: URLSearchParams, shop: ShopQuery): URLSearchParams {
  const next = new URLSearchParams(current);
  for (const key of SHOP_KEYS) {
    next.delete(key);
  }
  const query = shop.query.trim();
  if (query) {
    next.set("q", query);
  }
  if (shop.categoryId) {
    next.set("category", shop.categoryId);
  }
  if (shop.minPrice) {
    next.set("min", shop.minPrice);
  }
  if (shop.maxPrice) {
    next.set("max", shop.maxPrice);
  }
  for (const brand of shop.brands) {
    next.append("brand", brand);
  }
  if (shop.minRating) {
    next.set("rating", shop.minRating);
  }
  for (const level of shop.availability) {
    next.append("stock", level);
  }
  if (shop.discounted) {
    next.set("sale", "1");
  }
  if (shop.sortId !== "newest") {
    next.set("sort", shop.sortId);
  }
  if (shop.page > 0) {
    next.set("page", String(shop.page + 1));
  }
  if (shop.pageSize !== 12) {
    next.set("size", String(shop.pageSize));
  }
  return next;
}

export function pageSlice<T>(items: readonly T[], page: number, pageSize: number): { items: T[]; page: number; totalPages: number } {
  const size = PAGE_SIZES.includes(pageSize as PageSize) ? pageSize : 12;
  const totalPages = items.length === 0 ? 0 : Math.ceil(items.length / size);
  const safe = totalPages === 0 ? 0 : Math.min(Math.max(0, Math.trunc(page)), totalPages - 1);
  const start = safe * size;
  return { items: items.slice(start, start + size), page: safe, totalPages };
}
