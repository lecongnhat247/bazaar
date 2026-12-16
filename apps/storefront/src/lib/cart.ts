export type CartLine = {
  productId: string;
  name: string;
  unitPrice: string;
  currency: string;
  quantity: number;
};

const STORAGE_KEY = "bazaar-cart";

export function addLine(lines: CartLine[], line: CartLine): CartLine[] {
  const quantity = clamp(line.quantity);
  const existing = lines.find((item) => item.productId === line.productId);
  if (!existing) {
    return [...lines, { ...line, quantity }];
  }
  return lines.map((item) =>
    item.productId === line.productId
      ? {
          ...item,
          name: line.name,
          unitPrice: line.unitPrice,
          currency: line.currency,
          quantity: clamp(item.quantity + quantity),
        }
      : item,
  );
}

export function setQuantity(lines: CartLine[], productId: string, quantity: number): CartLine[] {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return lines.filter((item) => item.productId !== productId);
  }
  return lines.map((item) =>
    item.productId === productId ? { ...item, quantity: clamp(quantity) } : item,
  );
}

export function removeLine(lines: CartLine[], productId: string): CartLine[] {
  return lines.filter((item) => item.productId !== productId);
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

export type Basket = {
  lines: CartLine[];
  saved: CartLine[];
  selected: string[];
  coupon: string;
  dirty: boolean;
  serverUpdatedAt: string | null;
};

export type RemoteCart = {
  lines?: { productId?: string; quantity?: number }[];
  saved?: { productId?: string; quantity?: number }[];
  selected?: string[];
  couponCode?: string | null;
  updatedAt?: string | null;
};

export function checkoutLines(basket: Basket): CartLine[] {
  const chosen = new Set(basket.selected);
  return basket.lines.filter((line) => chosen.has(line.productId));
}

export function quantityWithinStock(quantity: number, available: number | null): number {
  const bounded = clamp(quantity);
  if (available == null || available < 1) {
    return bounded;
  }
  return Math.min(bounded, available);
}

/** Browser merchandise estimate. Shipping and tax are zero, and a coupon is not subtracted. */
export function browserEstimate(lines: CartLine[]): { merchandise: string; shipping: string; tax: string; shown: string; currency: string } | null {
  const total = cartTotal(lines);
  if (!total) {
    return null;
  }
  return { merchandise: total.amount, shipping: "0.00", tax: "0.00", shown: total.amount, currency: total.currency };
}

export function reconcileBasket(local: Basket, remote: RemoteCart | null): Basket {
  if (local.dirty) {
    return local;
  }
  if (!remote?.updatedAt) {
    if (local.lines.length === 0 && local.saved.length === 0 && local.coupon === "") {
      return local;
    }
    return { ...local, dirty: true };
  }
  if (remote.updatedAt === local.serverUpdatedAt) {
    return local;
  }
  const lines = remoteLines(remote.lines, [...local.lines, ...local.saved]);
  const saved = remoteLines(remote.saved, [...local.lines, ...local.saved]);
  const ids = new Set(lines.map((line) => line.productId));
  const selected = (remote.selected ?? []).filter((id) => ids.has(id));
  return {
    lines,
    saved,
    selected,
    coupon: (remote.couponCode ?? "").trim().slice(0, 40),
    dirty: false,
    serverUpdatedAt: remote.updatedAt,
  };
}

export function cartTotal(lines: CartLine[]): { amount: string; currency: string } | null {
  if (lines.length === 0) {
    return null;
  }
  const currency = lines[0].currency;
  if (lines.some((line) => line.currency !== currency)) {
    return null;
  }
  const cents = lines.reduce((sum, line) => sum + toCents(line.unitPrice) * line.quantity, 0);
  return { amount: (cents / 100).toFixed(2), currency };
}

const serverBasket: Basket = {
  lines: [],
  saved: [],
  selected: [],
  coupon: "",
  dirty: false,
  serverUpdatedAt: null,
};
let current = serverBasket;
let hydrated = false;
let revision = 0;
const listeners = new Set<() => void>();

export function subscribeCart(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCartSnapshot(): Basket {
  if (!hydrated) {
    current = readBasket();
    hydrated = true;
  }
  return current;
}

export function getServerCart(): Basket {
  return serverBasket;
}

export function addToCart(line: CartLine): void {
  const basket = getCartSnapshot();
  const lines = addLine(basket.lines, line);
  publish({
    ...basket,
    lines,
    saved: basket.saved.filter((item) => item.productId !== line.productId),
    selected: basket.selected.includes(line.productId) ? basket.selected : [...basket.selected, line.productId],
    dirty: true,
  });
}

export function changeCartQuantity(productId: string, quantity: number): void {
  const basket = getCartSnapshot();
  const lines = setQuantity(basket.lines, productId, quantity);
  publish(keepSelection({ ...basket, lines, dirty: true }));
}

export function removeFromCart(productId: string): void {
  const basket = getCartSnapshot();
  publish(keepSelection({ ...basket, lines: removeLine(basket.lines, productId), dirty: true }));
}

export function clearCart(): void {
  const basket = getCartSnapshot();
  publish({ ...basket, lines: [], selected: [], coupon: "", dirty: true });
}

export function selectCartLine(productId: string, on: boolean): void {
  const basket = getCartSnapshot();
  const selected = on
    ? basket.selected.includes(productId) ? basket.selected : [...basket.selected, productId]
    : basket.selected.filter((id) => id !== productId);
  publish({ ...basket, selected, dirty: true });
}

export function selectAllCartLines(on: boolean): void {
  const basket = getCartSnapshot();
  publish({ ...basket, selected: on ? basket.lines.map((line) => line.productId) : [], dirty: true });
}

export function saveForLater(productId: string): void {
  const basket = getCartSnapshot();
  const line = basket.lines.find((item) => item.productId === productId);
  if (!line) {
    return;
  }
  publish(keepSelection({
    ...basket,
    lines: removeLine(basket.lines, productId),
    saved: [line, ...basket.saved.filter((item) => item.productId !== productId)],
    dirty: true,
  }));
}

export function moveSavedToCart(productId: string): void {
  const basket = getCartSnapshot();
  const line = basket.saved.find((item) => item.productId === productId);
  if (!line) {
    return;
  }
  addToCart(line);
}

export function discardSaved(productId: string): void {
  const basket = getCartSnapshot();
  publish({
    ...basket,
    saved: basket.saved.filter((item) => item.productId !== productId),
    dirty: true,
  });
}

export function setCartCoupon(coupon: string): void {
  const basket = getCartSnapshot();
  publish({ ...basket, coupon: coupon.slice(0, 40), dirty: true });
}

export function finishCheckout(): void {
  const basket = getCartSnapshot();
  const bought = new Set(checkoutLines(basket).map((line) => line.productId));
  publish(keepSelection({
    ...basket,
    lines: basket.lines.filter((line) => !bought.has(line.productId)),
    coupon: "",
    dirty: true,
  }));
}

export function reconcileCart(remote: RemoteCart | null): void {
  const next = reconcileBasket(getCartSnapshot(), remote);
  if (next !== getCartSnapshot()) {
    publish(next);
  }
}

export function cartRevision(): number {
  return revision;
}

export function markCartClean(updatedAt: string, revisionAtSend: number): void {
  if (revision !== revisionAtSend) {
    return;
  }
  const basket = getCartSnapshot();
  publish({ ...basket, dirty: false, serverUpdatedAt: updatedAt });
}

export function remotePayload(basket: Basket): { lines: { productId: string; quantity: number }[]; saved: { productId: string; quantity: number }[]; selected: string[]; couponCode: string } {
  const item = (line: CartLine) => ({ productId: line.productId, quantity: line.quantity });
  return {
    lines: basket.lines.map(item),
    saved: basket.saved.map(item),
    selected: basket.selected,
    couponCode: basket.coupon.trim(),
  };
}

function publish(next: Basket): void {
  revision += 1;
  current = next;
  hydrated = true;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  listeners.forEach((listener) => listener());
}

function readBasket(): Basket {
  if (typeof window === "undefined") {
    return serverBasket;
  }
  try {
    return normalizeBasket(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]"));
  } catch {
    return { ...serverBasket };
  }
}

export function normalizeBasket(value: unknown): Basket {
  if (Array.isArray(value)) {
    const lines = value.filter(isLine);
    return { ...serverBasket, lines, selected: lines.map((line) => line.productId) };
  }
  if (typeof value !== "object" || value === null) {
    return { ...serverBasket };
  }
  const record = value as Partial<Basket> & { saved?: unknown; selected?: unknown };
  const lines = Array.isArray(record.lines) ? record.lines.filter(isLine) : [];
  const saved = Array.isArray(record.saved) ? record.saved.filter(isLine) : [];
  const ids = new Set(lines.map((line) => line.productId));
  const selected = Array.isArray(record.selected)
    ? record.selected.filter((id): id is string => typeof id === "string" && ids.has(id))
    : lines.map((line) => line.productId);
  return {
    lines,
    saved,
    selected,
    coupon: typeof record.coupon === "string" ? record.coupon.slice(0, 40) : "",
    dirty: record.dirty === true,
    serverUpdatedAt: typeof record.serverUpdatedAt === "string" ? record.serverUpdatedAt : null,
  };
}

function keepSelection(basket: Basket): Basket {
  const ids = new Set(basket.lines.map((line) => line.productId));
  return { ...basket, selected: basket.selected.filter((id) => ids.has(id)) };
}

function remoteLines(items: RemoteCart["lines"], known: CartLine[]): CartLine[] {
  const rows: CartLine[] = [];
  for (const item of items ?? []) {
    const quantity = item?.quantity;
    if (!item?.productId || !Number.isInteger(quantity) || quantity == null || quantity < 1 || quantity > 100) {
      continue;
    }
    if (rows.some((line) => line.productId === item.productId)) {
      continue;
    }
    const previous = known.find((line) => line.productId === item.productId);
    rows.push(previous
      ? { ...previous, quantity }
      : { productId: item.productId, name: "Saved product", unitPrice: "0.00", currency: "USD", quantity });
  }
  return rows;
}

function isLine(value: unknown): value is CartLine {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const line = value as CartLine;
  return typeof line.productId === "string"
    && typeof line.name === "string"
    && typeof line.unitPrice === "string"
    && typeof line.currency === "string"
    && Number.isInteger(line.quantity)
    && line.quantity > 0;
}

function clamp(quantity: number): number {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return 1;
  }
  return Math.min(quantity, 100);
}

function toCents(price: string): number {
  const [whole = "0", fraction = ""] = price.split(".");
  const digits = whole.replace("-", "");
  const padded = `${fraction}00`.slice(0, 2);
  const cents = Number(digits) * 100 + Number(padded);
  return whole.startsWith("-") ? -cents : cents;
}
