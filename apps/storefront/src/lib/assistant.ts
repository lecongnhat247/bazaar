export type AssistantProduct = {
  id: string;
  name: string;
  price: number | string;
  currency: string;
  brand?: string | null;
  description?: string | null;
  rating?: number | string | null;
  reviewCount?: number | null;
  attributes?: Record<string, string> | null;
};

export type ShopReply = {
  text: string;
  products: AssistantProduct[];
};

type Field = "material" | "color" | "size" | "price" | "rating" | "description";

type Plan =
  | { type: "help" }
  | { type: "compare-previous" }
  | { type: "cheaper" }
  | { type: "compare"; left: string; right: string }
  | { type: "variants"; name: string }
  | { type: "question"; name: string; field: Field }
  | { type: "budget"; query: string; cap: number }
  | { type: "discover"; query: string };

const VARIANT_KEYS = ["color", "size", "material"] as const;

export function plan(message: string, hasPrevious: boolean): Plan {
  const text = message.trim().replace(/\s+/g, " ");
  if (!text) {
    return { type: "help" };
  }
  if (hasPrevious && /^(compare them|compare these|compare the last ones)$/i.test(text)) {
    return { type: "compare-previous" };
  }
  if (hasPrevious && /^(which is cheaper|which costs less)$/i.test(text)) {
    return { type: "cheaper" };
  }
  const compared = text.match(/^compare\s+(.+?)\s+(?:and|with|vs\.?|versus)\s+(.+)$/i);
  if (compared) {
    return { type: "compare", left: compared[1].trim(), right: compared[2].trim() };
  }
  const options = text.match(/^(?:variants?|options)(?:\s+for)?(?:\s+the)?\s+(.+)$/i);
  if (options) {
    return { type: "variants", name: cleanName(options[1]) };
  }
  const madeOf = text.match(/^(?:what is|what's)\s+(?:the\s+)?(.+?)\s+made of\??$/i);
  if (madeOf) {
    return { type: "question", name: cleanName(madeOf[1]), field: "material" };
  }
  const fieldOf = text.match(/^(?:what(?:'s| is)?\s+)?(?:the\s+)?(color|colour|size|material|price|rating)(?:\s+of|\s+for|\s+on|\s+is)?(?:\s+the)?\s+(.+?)\??$/i);
  if (fieldOf) {
    const field = fieldOf[1].toLowerCase() === "colour" ? "color" : fieldOf[1].toLowerCase() as Field;
    return { type: "question", name: cleanName(fieldOf[2]), field };
  }
  const about = text.match(/^(?:tell me about|describe)\s+(?:the\s+)?(.+?)\??$/i);
  if (about) {
    return { type: "question", name: cleanName(about[1]), field: "description" };
  }
  const cap = budgetCap(text);
  if (cap != null && /\b(recommend|budget|under|below|within|cheaper)\b/i.test(text)) {
    return { type: "budget", query: catalogQuery(text), cap };
  }
  return { type: "discover", query: catalogQuery(text) };
}

export function catalogQuery(message: string): string {
  return message
    .replace(/\b(recommend|recommendation|products?|show me|something|please|help me find|looking for)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function budgetCap(message: string): number | null {
  const match = message.match(/(?:under|below|within|budget(?: of)?|less than|up to)\s+\$?\s*(\d+(?:\.\d{1,2})?)/i)
    ?? message.match(/\$\s*(\d+(?:\.\d{1,2})?)\s+or less/i);
  if (!match) {
    return null;
  }
  const amount = Number(match[1]);
  return Number.isFinite(amount) ? amount : null;
}

export function withinBudget(products: AssistantProduct[], cap: number): AssistantProduct[] {
  return products
    .filter((product) => {
      const price = amount(product.price);
      return price != null && price <= cap;
    })
    .sort((left, right) => (amount(left.price) ?? 0) - (amount(right.price) ?? 0))
    .slice(0, 3);
}

export function bestMatch(name: string, products: AssistantProduct[]): AssistantProduct | null {
  const needle = name.trim().toLowerCase();
  if (!needle || needle === "it" || needle === "this" || needle === "that") {
    return products[0] ?? null;
  }
  const exact = products.find((product) => product.name.toLowerCase() === needle);
  if (exact) {
    return exact;
  }
  return products.find((product) => product.name.toLowerCase().includes(needle)) ?? products[0] ?? null;
}

export function speak(plan: Plan, products: AssistantProduct[], previous: AssistantProduct[]): ShopReply {
  if (plan.type === "help") {
    return {
      text: "Ask for a product, a budget, a comparison, or a stored detail such as color or material. Answers use the catalog only.",
      products: [],
    };
  }
  if (plan.type === "compare-previous" || plan.type === "cheaper") {
    return compare(previous, plan.type === "cheaper");
  }
  if (plan.type === "compare") {
    return compare(products, false);
  }
  if (plan.type === "budget") {
    const picks = withinBudget(products, plan.cap);
    if (picks.length === 0) {
      return { text: `Nothing in the catalog is at or under ${plan.cap.toFixed(2)} USD for that request.`, products: [] };
    }
    const lines = picks.map((product) => `${product.name}, ${priceOf(product)}`);
    return {
      text: `Within ${plan.cap.toFixed(2)} USD, the closest catalog matches are ${lines.join("; ")}. Checkout prices the order again.`,
      products: picks,
    };
  }
  if (plan.type === "variants") {
    const product = bestMatch(plan.name, products.length > 0 ? products : previous);
    if (!product) {
      return { text: "The catalog has no product by that name.", products: [] };
    }
    return { text: variantText(product), products: [product] };
  }
  if (plan.type === "question") {
    const pool = products.length > 0 ? products : previous;
    const product = bestMatch(plan.name, pool);
    if (!product) {
      return { text: "The catalog has no product by that name.", products: [] };
    }
    return { text: answerField(product, plan.field), products: [product] };
  }
  const listed = products.slice(0, 3);
  if (listed.length === 0) {
    return { text: "Nothing in the catalog matched that. Try a product name, a budget, or two names to compare.", products: [] };
  }
  const lines = listed.map((product) => `${product.name}, ${priceOf(product)}`);
  return {
    text: `These catalog matches are ${lines.join("; ")}. Ask to compare them, or ask about color, size, or material.`,
    products: listed,
  };
}

export async function answerShopper(
  message: string,
  previous: AssistantProduct[],
  load: (query: string) => Promise<AssistantProduct[]>,
): Promise<ShopReply> {
  const next = plan(message, previous.length > 0);
  if (next.type === "help" || next.type === "compare-previous" || next.type === "cheaper") {
    return speak(next, [], previous);
  }
  if (next.type === "compare") {
    const [left, right] = await Promise.all([load(next.left), load(next.right)]);
    const pair = [bestMatch(next.left, left), bestMatch(next.right, right)].filter((item): item is AssistantProduct => item != null);
    return speak(next, pair, previous);
  }
  if (next.type === "budget") {
    return speak(next, await load(next.query || message), previous);
  }
  if (next.type === "variants" || next.type === "question") {
    const name = next.name;
    const pool = /^(it|this|that)$/i.test(name) ? previous : await load(catalogQuery(name));
    return speak(next, pool, previous);
  }
  return speak(next, await load(next.query || message), previous);
}

function compare(products: AssistantProduct[], cheaperOnly: boolean): ShopReply {
  const unique = products.filter((product, index) => products.findIndex((item) => item.id === product.id) === index);
  if (unique.length < 2) {
    return { text: "Name two products, for example: compare Canvas tote and Wool scarf.", products: unique };
  }
  const [left, right] = unique;
  const leftPrice = amount(left.price);
  const rightPrice = amount(right.price);
  let cheaper = "The catalog prices are listed above.";
  if (leftPrice != null && rightPrice != null) {
    if (leftPrice === rightPrice) {
      cheaper = "The catalog prices are equal.";
    } else {
      cheaper = leftPrice < rightPrice
        ? `${left.name} has the lower catalog price.`
        : `${right.name} has the lower catalog price.`;
    }
  }
  if (cheaperOnly) {
    return { text: cheaper, products: [left, right] };
  }
  return {
    text: `${summary(left)} ${summary(right)} ${cheaper}`,
    products: [left, right],
  };
}

function summary(product: AssistantProduct): string {
  const bits = [priceOf(product)];
  const color = attribute(product, "color");
  const material = attribute(product, "material");
  if (color) {
    bits.push(`color ${color}`);
  }
  if (material) {
    bits.push(`material ${material}`);
  }
  if (product.rating != null && String(product.rating).length > 0) {
    bits.push(`rating ${product.rating}`);
  }
  return `${product.name}: ${bits.join(", ")}.`;
}

function variantText(product: AssistantProduct): string {
  const stored = VARIANT_KEYS.flatMap((key) => {
    const value = attribute(product, key);
    return value ? [`${key} ${value}`] : [];
  });
  const listed = stored.length > 0 ? stored.join(", ") : "no color, size, or material";
  return `${product.name} is one catalog item, so there is no second variant to select. The stored options are ${listed}.`;
}

function answerField(product: AssistantProduct, field: Field): string {
  if (field === "price") {
    return `${product.name} is ${priceOf(product)} in the catalog. Checkout prices the order again.`;
  }
  if (field === "rating") {
    if (product.rating == null || String(product.rating).length === 0) {
      return `The catalog does not list a rating for ${product.name}.`;
    }
    const reviews = product.reviewCount ?? 0;
    return `${product.name} is rated ${product.rating} from ${reviews} reviews.`;
  }
  if (field === "description") {
    const description = product.description?.trim();
    if (!description) {
      return `The catalog does not list a description for ${product.name}.`;
    }
    return `${product.name}: ${description}`;
  }
  const value = attribute(product, field);
  if (!value) {
    return `The catalog does not list a ${field} for ${product.name}.`;
  }
  return `${product.name} ${field} is ${value}.`;
}

function attribute(product: AssistantProduct, key: string): string {
  const found = Object.entries(product.attributes ?? {}).find(([name]) => name.toLowerCase() === key);
  return found?.[1]?.trim() ?? "";
}

function priceOf(product: AssistantProduct): string {
  const value = amount(product.price);
  return `${(value ?? 0).toFixed(2)} ${product.currency || "USD"}`;
}

function amount(value: number | string): number | null {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function cleanName(value: string): string {
  return value.replace(/[?.!]+$/g, "").replace(/^(the|a|an)\s+/i, "").trim();
}
