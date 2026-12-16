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
