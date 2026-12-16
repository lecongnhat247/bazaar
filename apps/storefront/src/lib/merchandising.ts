export type StockLevel = "in" | "low" | "out";

export function asAmount(value: number | string | null | undefined): number | null {
  if (value == null || value === "") {
    return null;
  }
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

export function discountPercent(price: number | string, compareAt: number | string | null | undefined): number | null {
  const current = asAmount(price);
  const original = asAmount(compareAt);
  if (current == null || original == null || original <= current || current <= 0) {
    return null;
  }
  return Math.round(((original - current) / original) * 100);
}

export function stockLevel(available: number): StockLevel {
  if (!Number.isInteger(available) || available <= 0) {
    return "out";
  }
  if (available <= 5) {
    return "low";
  }
  return "in";
}

export function stockLabel(level: StockLevel): string {
  if (level === "out") {
    return "Out of stock";
  }
  if (level === "low") {
    return "Low stock";
  }
  return "In stock";
}

export type FilterProduct = {
  id: string;
  brand?: string | null;
  price: number | string;
  compareAtPrice?: number | string | null;
  rating?: number | string | null;
};

export type BrandCount = { name: string; count: number };

export function matchesBrand(product: FilterProduct, brands: string[]): boolean {
  if (brands.length === 0) {
    return true;
  }
  const brand = product.brand?.trim();
  if (!brand) {
    return false;
  }
  const needle = brand.toLowerCase();
  return brands.some((item) => item.toLowerCase() === needle);
}

export function matchesRating(product: FilterProduct, minRating: number | null): boolean {
  if (minRating == null) {
    return true;
  }
  const rating = typeof product.rating === "number" ? product.rating : Number(product.rating);
  return Number.isFinite(rating) && rating >= minRating;
}

export function matchesDiscount(product: FilterProduct, discounted: boolean): boolean {
  if (!discounted) {
    return true;
  }
  return discountPercent(product.price, product.compareAtPrice) != null;
}

export function matchesAvailability(level: StockLevel | null, selected: StockLevel[]): boolean {
  if (selected.length === 0) {
    return true;
  }
  return level != null && selected.includes(level);
}

export function brandCounts(products: FilterProduct[], selected: string[]): BrandCount[] {
  const counts = new Map<string, number>();
  for (const product of products) {
    const name = product.brand?.trim();
    if (!name) {
      continue;
    }
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  for (const name of selected) {
    if (![...counts.keys()].some((item) => item.toLowerCase() === name.toLowerCase())) {
      counts.set(name, 0);
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function availabilityLevel(stock: Record<string, number> | null, productId: string): StockLevel | null {
  if (!stock) {
    return null;
  }
  return stockLevel(stock[productId] ?? 0);
}
