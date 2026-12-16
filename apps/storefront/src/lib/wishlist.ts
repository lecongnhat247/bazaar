export type Wishlist = {
  id: string;
  name: string;
  productIds: string[];
};

export type WishlistBook = {
  lists: Wishlist[];
  activeId: string;
};

export type SeenProduct = {
  price: string;
  onSale: boolean;
  available: number | null;
};

export type WishlistObservation = {
  productId: string;
  name: string;
  price: string;
  onSale: boolean;
  available: number | null;
};

export type WishlistNotice = {
  id: string;
  productId: string;
  kind: "sale" | "stock";
  text: string;
};

const BOOK_KEY = "bazaar-wishlist";
const SEEN_KEY = "bazaar-wishlist-seen";
const NOTICE_KEY = "bazaar-wishlist-notices";
const LIST_LIMIT = 5;
const ITEM_LIMIT = 40;
const NOTICE_LIMIT = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const savedList: Wishlist = { id: "saved", name: "Saved", productIds: [] };
const emptyBook: WishlistBook = { lists: [savedList], activeId: savedList.id };
const emptyIds: string[] = [];
const emptyNotices: WishlistNotice[] = [];

let book = emptyBook;
let ids = emptyIds;
let notices = emptyNotices;
let bookReady = false;
let noticesReady = false;
const listeners = new Set<() => void>();
const noticeListeners = new Set<() => void>();

export function toggleSaved(productIds: string[], productId: string): string[] {
  return productIds.includes(productId) ? productIds.filter((id) => id !== productId) : [...productIds, productId];
}

export function rememberSaved(productIds: string[], productId: string): string[] {
  return productIds.includes(productId) ? productIds : [...productIds, productId];
}

export function favoriteIds(value: WishlistBook): string[] {
  const seen = new Set<string>();
  const next: string[] = [];
  for (const list of value.lists) {
    for (const id of list.productIds) {
      if (seen.has(id)) {
        continue;
      }
      seen.add(id);
      next.push(id);
    }
  }
  return next;
}

export function normalizeBook(value: unknown): WishlistBook {
  if (Array.isArray(value)) {
    return {
      lists: [{ ...savedList, productIds: cleanIds(value) }],
      activeId: savedList.id,
    };
  }
  if (!value || typeof value !== "object" || !("lists" in value) || !Array.isArray(value.lists)) {
    return emptyBook;
  }
  const lists = value.lists.map(cleanList).filter((list): list is Wishlist => list !== null).slice(0, LIST_LIMIT);
  if (lists.length === 0) {
    return emptyBook;
  }
  const activeId = "activeId" in value && typeof value.activeId === "string" && lists.some((list) => list.id === value.activeId)
    ? value.activeId
    : lists[0].id;
  return { lists, activeId };
}

export function toggleFavorite(value: WishlistBook, productId: string): { ok: true; book: WishlistBook } | { ok: false; reason: string } {
  const id = cleanId(productId);
  if (!id) {
    return { ok: false, reason: "That product cannot be saved." };
  }
  if (favoriteIds(value).includes(id)) {
    return { ok: true, book: removeFavorite(value, id) };
  }
  return addFavorite(value, id);
}

export function addFavorite(value: WishlistBook, productId: string): { ok: true; book: WishlistBook } | { ok: false; reason: string } {
  const id = cleanId(productId);
  if (!id) {
    return { ok: false, reason: "That product cannot be saved." };
  }
  const without = removeFavorite(value, id);
  const active = without.lists.find((list) => list.id === without.activeId) ?? without.lists[0];
  if (!active) {
    return { ok: false, reason: "Create a list first." };
  }
  if (active.productIds.length >= ITEM_LIMIT) {
    return { ok: false, reason: "This list already has 40 products." };
  }
  return {
    ok: true,
    book: {
      ...without,
      lists: without.lists.map((list) => list.id === active.id ? { ...list, productIds: [...list.productIds, id] } : list),
    },
  };
}

export function removeFavorite(value: WishlistBook, productId: string): WishlistBook {
  return {
    ...value,
    lists: value.lists.map((list) => ({ ...list, productIds: list.productIds.filter((id) => id !== productId) })),
  };
}

export function createList(value: WishlistBook, name: string, id: string): { ok: true; book: WishlistBook } | { ok: false; reason: string } {
  const label = cleanName(name);
  const listId = cleanId(id) ?? (id === "saved" ? id : null);
  if (!label) {
    return { ok: false, reason: "Enter a list name." };
  }
  if (!listId || value.lists.some((list) => list.id === listId)) {
    return { ok: false, reason: "That list could not be created." };
  }
  if (value.lists.length >= LIST_LIMIT) {
    return { ok: false, reason: "Five lists is the limit on this browser." };
  }
  return {
    ok: true,
    book: { lists: [...value.lists, { id: listId, name: label, productIds: [] }], activeId: listId },
  };
}

export function renameList(value: WishlistBook, id: string, name: string): WishlistBook {
  const label = cleanName(name);
  if (!label) {
    return value;
  }
  return { ...value, lists: value.lists.map((list) => list.id === id ? { ...list, name: label } : list) };
}

export function deleteList(value: WishlistBook, id: string): WishlistBook {
  if (value.lists.length < 2) {
    return value;
  }
  const lists = value.lists.filter((list) => list.id !== id);
  return { lists, activeId: value.activeId === id ? lists[0].id : value.activeId };
}

export function chooseList(value: WishlistBook, id: string): WishlistBook {
  return value.lists.some((list) => list.id === id) ? { ...value, activeId: id } : value;
}

export function moveProduct(value: WishlistBook, productId: string, listId: string): WishlistBook {
  if (!value.lists.some((list) => list.id === listId) || !favoriteIds(value).includes(productId)) {
    return value;
  }
  const target = value.lists.find((list) => list.id === listId);
  if (!target || (target.productIds.length >= ITEM_LIMIT && !target.productIds.includes(productId))) {
    return value;
  }
  const cleared = removeFavorite(value, productId);
  return {
    ...cleared,
    lists: cleared.lists.map((list) => list.id === listId ? { ...list, productIds: [...list.productIds, productId] } : list),
  };
}

export function importShared(value: WishlistBook, name: string, productIds: string[], id: string): WishlistBook {
  const ids = cleanIds(productIds).filter((productId) => !favoriteIds(value).includes(productId)).slice(0, ITEM_LIMIT);
  if (ids.length === 0) {
    return value;
  }
  const created = createList(value, name || "Shared", id);
  if (created.ok) {
    return {
      ...created.book,
      lists: created.book.lists.map((list) => list.id === created.book.activeId ? { ...list, productIds: ids } : list),
    };
  }
  const active = value.lists.find((list) => list.id === value.activeId) ?? value.lists[0];
  const room = ITEM_LIMIT - active.productIds.length;
  return {
    ...value,
    lists: value.lists.map((list) => list.id === active.id ? { ...list, productIds: [...list.productIds, ...ids.slice(0, room)] } : list),
  };
}

export function encodeShare(list: Wishlist): string {
  const json = JSON.stringify({ name: list.name, ids: list.productIds.slice(0, ITEM_LIMIT) });
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function decodeShare(value: string): { name: string; productIds: string[] } | null {
  if (!value || value.length > 4000) {
    return null;
  }
  try {
    const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { name?: unknown; ids?: unknown };
    const name = cleanName(typeof parsed.name === "string" ? parsed.name : "") ?? "Shared";
    const productIds = cleanIds(parsed.ids);
    return productIds.length > 0 ? { name, productIds } : null;
  } catch {
    return null;
  }
}

export function observeWishlist(
  savedIds: string[],
  seen: Record<string, SeenProduct>,
  rows: WishlistObservation[],
): { seen: Record<string, SeenProduct>; notices: WishlistNotice[] } {
  const saved = new Set(savedIds);
  const next = { ...seen };
  const notices: WishlistNotice[] = [];
  for (const row of rows) {
    if (!saved.has(row.productId) || !row.name.trim() || !row.price) {
      continue;
    }
    const previous = seen[row.productId];
    const available = row.available == null ? previous?.available ?? null : row.available;
    if (previous && !previous.onSale && row.onSale) {
      notices.push({
        id: `sale:${row.productId}:${row.price}`,
        productId: row.productId,
        kind: "sale",
        text: `${row.name.trim()} is on sale at ${row.price}.`,
      });
    }
    if (previous && previous.available === 0 && available != null && available > 0) {
      notices.push({
        id: `stock:${row.productId}:${available}`,
        productId: row.productId,
        kind: "stock",
        text: `${row.name.trim()} is available again.`,
      });
    }
    next[row.productId] = { price: row.price, onSale: row.onSale, available };
  }
  return { seen: next, notices };
}

export function subscribeWishlist(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getWishlistSnapshot(): string[] {
  hydrateBook();
  return ids;
}

export function getServerWishlist(): string[] {
  return emptyIds;
}

export function getWishlistBookSnapshot(): WishlistBook {
  hydrateBook();
  return book;
}

export function getServerWishlistBook(): WishlistBook {
  return emptyBook;
}

export function toggleWishlist(productId: string): string | null {
  const result = toggleFavorite(getWishlistBookSnapshot(), productId);
  if (!result.ok) {
    return result.reason;
  }
  publishBook(result.book);
  return null;
}

export function rememberWishlist(productId: string): string | null {
  const result = addFavorite(getWishlistBookSnapshot(), productId);
  if (!result.ok) {
    return result.reason;
  }
  publishBook(result.book);
  return null;
}

export function saveWishlistBook(next: WishlistBook): void {
  publishBook(normalizeBook(next));
}

export function subscribeNotices(listener: () => void): () => void {
  noticeListeners.add(listener);
  return () => noticeListeners.delete(listener);
}

export function getNoticeSnapshot(): WishlistNotice[] {
  hydrateNotices();
  return notices;
}

export function getServerNotices(): WishlistNotice[] {
  return emptyNotices;
}

export function dismissNotice(id: string): void {
  publishNotices(getNoticeSnapshot().filter((notice) => notice.id !== id));
}

export function dismissNotices(): void {
  publishNotices([]);
}

export function noteObservations(rows: WishlistObservation[]): void {
  const saved = favoriteIds(getWishlistBookSnapshot());
  const result = observeWishlist(saved, readSeen(), rows);
  writeJson(SEEN_KEY, result.seen);
  if (result.notices.length === 0) {
    return;
  }
  const merged = [...getNoticeSnapshot()];
  for (const notice of result.notices) {
    if (!merged.some((item) => item.id === notice.id)) {
      merged.unshift(notice);
    }
  }
  publishNotices(merged.slice(0, NOTICE_LIMIT));
}

function publishBook(next: WishlistBook): void {
  book = next;
  ids = favoriteIds(next);
  bookReady = true;
  writeJson(BOOK_KEY, next);
  listeners.forEach((listener) => listener());
}

function publishNotices(next: WishlistNotice[]): void {
  notices = next;
  noticesReady = true;
  writeJson(NOTICE_KEY, next);
  noticeListeners.forEach((listener) => listener());
}

function hydrateBook(): void {
  if (bookReady) {
    return;
  }
  book = normalizeBook(readJson(BOOK_KEY));
  ids = favoriteIds(book);
  bookReady = true;
}

function hydrateNotices(): void {
  if (noticesReady) {
    return;
  }
  const parsed = readJson(NOTICE_KEY);
  notices = Array.isArray(parsed) ? parsed.map(cleanNotice).filter((notice): notice is WishlistNotice => notice !== null).slice(0, NOTICE_LIMIT) : [];
  noticesReady = true;
}

function readSeen(): Record<string, SeenProduct> {
  const parsed = readJson(SEEN_KEY);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }
  const seen: Record<string, SeenProduct> = {};
  for (const [id, value] of Object.entries(parsed)) {
    if (!cleanId(id) || !value || typeof value !== "object") {
      continue;
    }
    const row = value as Partial<SeenProduct>;
    if (typeof row.price !== "string" || typeof row.onSale !== "boolean") {
      continue;
    }
    seen[id] = { price: row.price, onSale: row.onSale, available: Number.isInteger(row.available) ? row.available as number : null };
  }
  return seen;
}

function cleanList(value: unknown): Wishlist | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Partial<Wishlist>;
  const id = row.id === "saved" ? "saved" : cleanId(row.id);
  const name = cleanName(typeof row.name === "string" ? row.name : "");
  if (!id || !name) {
    return null;
  }
  return { id, name, productIds: cleanIds(row.productIds) };
}

function cleanNotice(value: unknown): WishlistNotice | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Partial<WishlistNotice>;
  const productId = cleanId(row.productId);
  if (typeof row.id !== "string" || !productId || (row.kind !== "sale" && row.kind !== "stock") || typeof row.text !== "string") {
    return null;
  }
  return { id: row.id.slice(0, 120), productId, kind: row.kind, text: row.text.slice(0, 180) };
}

function cleanIds(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const ids: string[] = [];
  for (const item of value) {
    const id = cleanId(item);
    if (id && !ids.includes(id)) {
      ids.push(id);
    }
  }
  return ids.slice(0, ITEM_LIMIT);
}

function cleanId(value: unknown): string | null {
  return typeof value === "string" && UUID.test(value) ? value.toLowerCase() : null;
}

function cleanName(value: string): string | null {
  const name = value.replace(/\s+/g, " ").trim();
  return name ? name.slice(0, 40) : null;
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
