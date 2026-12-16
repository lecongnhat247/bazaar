const STORAGE_KEY = "bazaar-wishlist";

const empty: string[] = [];
let current = empty;
let hydrated = false;
const listeners = new Set<() => void>();

export function toggleSaved(ids: string[], productId: string): string[] {
  return ids.includes(productId) ? ids.filter((id) => id !== productId) : [...ids, productId];
}

export function rememberSaved(ids: string[], productId: string): string[] {
  return ids.includes(productId) ? ids : [...ids, productId];
}

export function subscribeWishlist(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getWishlistSnapshot(): string[] {
  if (!hydrated) {
    current = readWishlist();
    hydrated = true;
  }
  return current;
}

export function getServerWishlist(): string[] {
  return empty;
}

export function toggleWishlist(productId: string): void {
  replaceWishlist(toggleSaved(getWishlistSnapshot(), productId));
}

export function rememberWishlist(productId: string): void {
  replaceWishlist(rememberSaved(getWishlistSnapshot(), productId));
}

function replaceWishlist(ids: string[]): void {
  current = ids;
  hydrated = true;
  writeWishlist(current);
  listeners.forEach((listener) => listener());
}

export function readWishlist(): string[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((id): id is string => typeof id === "string" && id.length > 0);
  } catch {
    return [];
  }
}

function writeWishlist(ids: string[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
}
