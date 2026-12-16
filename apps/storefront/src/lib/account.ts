export type Address = {
  id: string;
  label: string;
  recipient: string;
  line1: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  preferred: boolean;
};

export type AddressDraft = Omit<Address, "id" | "preferred">;

export type RecentProduct = {
  id: string;
  name: string;
  price: string;
  currency: string;
  image?: string;
};

export type ShoppingPreferences = {
  categoryId: string;
};

const ADDRESS_KEY = "bazaar-addresses";
const RECENT_KEY = "bazaar-recent-products";
const PREFERENCE_KEY = "bazaar-preferences";
const ADDRESS_LIMIT = 5;
const RECENT_LIMIT = 8;

const emptyAddresses: Address[] = [];
const emptyRecent: RecentProduct[] = [];
const emptyPreferences: ShoppingPreferences = { categoryId: "" };

let addresses = emptyAddresses;
let recent = emptyRecent;
let preferences = emptyPreferences;
let addressesReady = false;
let recentReady = false;
let preferencesReady = false;
const addressListeners = new Set<() => void>();
const recentListeners = new Set<() => void>();
const preferenceListeners = new Set<() => void>();

export function addAddress(current: Address[], draft: AddressDraft): { ok: true; addresses: Address[] } | { ok: false; reason: string } {
  const next = cleanDraft(draft);
  if (!next) {
    return { ok: false, reason: "Enter a label, recipient, street, city, and country." };
  }
  if (current.length >= ADDRESS_LIMIT) {
    return { ok: false, reason: "Five addresses is the limit on this browser." };
  }
  const address: Address = { ...next, id: crypto.randomUUID(), preferred: current.length === 0 };
  return { ok: true, addresses: [...current, address] };
}

export function removeAddress(current: Address[], id: string): Address[] {
  const remaining = current.filter((address) => address.id !== id);
  if (remaining.length > 0 && !remaining.some((address) => address.preferred)) {
    remaining[0] = { ...remaining[0], preferred: true };
  }
  return remaining;
}

export function preferAddress(current: Address[], id: string): Address[] {
  if (!current.some((address) => address.id === id)) {
    return current;
  }
  return current.map((address) => ({ ...address, preferred: address.id === id }));
}

export function rememberProduct(current: RecentProduct[], product: RecentProduct): RecentProduct[] {
  const next = cleanProduct(product);
  if (!next) {
    return current;
  }
  return [next, ...current.filter((item) => item.id !== next.id)].slice(0, RECENT_LIMIT);
}

export function normalizePreferences(value: unknown): ShoppingPreferences {
  if (!value || typeof value !== "object" || !("categoryId" in value) || typeof value.categoryId !== "string") {
    return { categoryId: "" };
  }
  const categoryId = value.categoryId.trim();
  return { categoryId: categoryId.length <= 80 ? categoryId : "" };
}

export function subscribeAddresses(listener: () => void): () => void {
  addressListeners.add(listener);
  return () => addressListeners.delete(listener);
}

export function getAddressSnapshot(): Address[] {
  if (!addressesReady) {
    addresses = readAddresses();
    addressesReady = true;
  }
  return addresses;
}

export function getServerAddresses(): Address[] {
  return emptyAddresses;
}

export function saveAddress(draft: AddressDraft): string | null {
  const result = addAddress(getAddressSnapshot(), draft);
  if (!result.ok) {
    return result.reason;
  }
  replaceAddresses(result.addresses);
  return null;
}

export function discardAddress(id: string): void {
  replaceAddresses(removeAddress(getAddressSnapshot(), id));
}

export function chooseAddress(id: string): void {
  replaceAddresses(preferAddress(getAddressSnapshot(), id));
}

export function subscribeRecent(listener: () => void): () => void {
  recentListeners.add(listener);
  return () => recentListeners.delete(listener);
}

export function getRecentSnapshot(): RecentProduct[] {
  if (!recentReady) {
    recent = readRecent();
    recentReady = true;
  }
  return recent;
}

export function getServerRecent(): RecentProduct[] {
  return emptyRecent;
}

export function rememberView(product: RecentProduct): void {
  replaceRecent(rememberProduct(getRecentSnapshot(), product));
}

export function subscribePreferences(listener: () => void): () => void {
  preferenceListeners.add(listener);
  return () => preferenceListeners.delete(listener);
}

export function getPreferenceSnapshot(): ShoppingPreferences {
  if (!preferencesReady) {
    preferences = readPreferences();
    preferencesReady = true;
  }
  return preferences;
}

export function getServerPreferences(): ShoppingPreferences {
  return emptyPreferences;
}

export function savePreference(categoryId: string): void {
  preferences = normalizePreferences({ categoryId });
  preferencesReady = true;
  writeJson(PREFERENCE_KEY, preferences);
  preferenceListeners.forEach((listener) => listener());
}

function replaceAddresses(next: Address[]): void {
  addresses = next;
  addressesReady = true;
  writeJson(ADDRESS_KEY, next);
  addressListeners.forEach((listener) => listener());
}

function replaceRecent(next: RecentProduct[]): void {
  recent = next;
  recentReady = true;
  writeJson(RECENT_KEY, next);
  recentListeners.forEach((listener) => listener());
}

function readAddresses(): Address[] {
  const parsed = readJson(ADDRESS_KEY);
  if (!Array.isArray(parsed)) {
    return [];
  }
  const cleaned = parsed.map(cleanAddress).filter((address): address is Address => address !== null).slice(0, ADDRESS_LIMIT);
  if (cleaned.length > 0 && !cleaned.some((address) => address.preferred)) {
    cleaned[0] = { ...cleaned[0], preferred: true };
  }
  return cleaned;
}

function readRecent(): RecentProduct[] {
  const parsed = readJson(RECENT_KEY);
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed.map(cleanProduct).filter((product): product is RecentProduct => product !== null).slice(0, RECENT_LIMIT);
}

function readPreferences(): ShoppingPreferences {
  return normalizePreferences(readJson(PREFERENCE_KEY));
}

function cleanDraft(draft: AddressDraft): AddressDraft | null {
  const label = clip(draft.label, 40);
  const recipient = clip(draft.recipient, 80);
  const line1 = clip(draft.line1, 120);
  const city = clip(draft.city, 80);
  const country = clip(draft.country, 80);
  if (!label || !recipient || !line1 || !city || !country) {
    return null;
  }
  return {
    label,
    recipient,
    line1,
    city,
    region: clip(draft.region, 80) ?? "",
    postalCode: clip(draft.postalCode, 20) ?? "",
    country,
  };
}

function cleanAddress(value: unknown): Address | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Partial<Address>;
  if (typeof row.id !== "string" || row.id.length < 8 || row.id.length > 80) {
    return null;
  }
  const draft = cleanDraft({
    label: text(row.label),
    recipient: text(row.recipient),
    line1: text(row.line1),
    city: text(row.city),
    region: text(row.region),
    postalCode: text(row.postalCode),
    country: text(row.country),
  });
  if (!draft) {
    return null;
  }
  return { ...draft, id: row.id, preferred: row.preferred === true };
}

function cleanProduct(value: unknown): RecentProduct | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Partial<RecentProduct>;
  const id = clip(text(row.id), 80);
  const name = clip(text(row.name), 160);
  const price = clip(text(row.price), 20);
  const currency = text(row.currency).trim().toUpperCase();
  if (!id || !name || !price || !/^[A-Z]{3}$/.test(currency)) {
    return null;
  }
  const image = typeof row.image === "string" && row.image.startsWith("/media/") && row.image.length < 200 ? row.image : undefined;
  return { id, name, price, currency, ...(image ? { image } : {}) };
}

function clip(value: string, max: number): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.slice(0, max);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readJson(key: string): unknown {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null") as unknown;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(key, JSON.stringify(value));
}
