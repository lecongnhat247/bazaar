const VARIANT_KEYS = ["size", "color", "material"] as const;

export type VariantFact = { key: (typeof VARIANT_KEYS)[number]; label: string; value: string };

export const HANDLING_BUSINESS_DAYS = 2;
export const TRANSIT_MIN_DAYS = 5;
export const TRANSIT_MAX_DAYS = 7;

export function attributeLabel(key: string): string {
  const cleaned = key.replace(/[_-]+/g, " ").trim();
  if (!cleaned) {
    return key;
  }
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function variantFacts(attributes: Record<string, string> | null | undefined): VariantFact[] {
  const entries = Object.entries(attributes ?? {});
  return VARIANT_KEYS.flatMap((key) => {
    const found = entries.find(([name]) => name.toLowerCase() === key);
    const value = found?.[1]?.trim() ?? "";
    if (!value) {
      return [];
    }
    return [{ key, label: attributeLabel(key), value }];
  });
}

export function specificationRows(attributes: Record<string, string> | null | undefined): { label: string; value: string }[] {
  return Object.entries(attributes ?? {})
    .map(([key, value]) => ({ label: attributeLabel(key), value: value.trim() }))
    .filter((row) => row.value.length > 0)
    .sort((left, right) => left.label.localeCompare(right.label));
}

export function clampQuantity(quantity: number, available: number | null): number {
  const cap = available == null ? 100 : Math.min(100, Math.max(0, available));
  if (cap < 1) {
    return 1;
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    return 1;
  }
  return Math.min(quantity, cap);
}

export function addBusinessDays(start: Date, days: number): Date {
  const date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  let remaining = days;
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return date;
}

export function deliveryWindow(start: Date): { from: Date; to: Date } {
  const shipped = addBusinessDays(start, HANDLING_BUSINESS_DAYS);
  return {
    from: addBusinessDays(shipped, TRANSIT_MIN_DAYS),
    to: addBusinessDays(shipped, TRANSIT_MAX_DAYS),
  };
}

export function formatDay(date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}
