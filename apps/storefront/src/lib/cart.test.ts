import assert from "node:assert/strict";
import test from "node:test";
import { addLine, browserEstimate, cartCount, cartTotal, checkoutLines, normalizeBasket, quantityWithinStock, reconcileBasket, removeLine, setQuantity, type Basket, type CartLine } from "./cart.ts";

const lamp: CartLine = {
  productId: "lamp",
  name: "Desk lamp",
  unitPrice: "25.00",
  currency: "USD",
  quantity: 1,
};

test("the same product adds quantity and stays within 100", () => {
  const once = addLine([], lamp);
  const twice = addLine(once, { ...lamp, quantity: 2 });
  assert.equal(cartCount(twice), 3);
  assert.deepEqual(cartTotal(twice), { amount: "75.00", currency: "USD" });

  const capped = addLine(twice, { ...lamp, quantity: 200 });
  assert.equal(capped[0].quantity, 100);
});

test("zero quantity removes the line", () => {
  const lines = setQuantity([lamp], "lamp", 0);
  assert.deepEqual(removeLine(lines, "lamp"), []);
  assert.equal(cartTotal([]), null);
});

test("checkout uses the selected lines and does not price a coupon, shipping, or tax", () => {
  const basket: Basket = {
    lines: [lamp, { ...lamp, productId: "shirt", name: "Shirt", unitPrice: "10.00", quantity: 2 }],
    saved: [],
    selected: ["lamp"],
    coupon: "SPRING",
    dirty: false,
    serverUpdatedAt: null,
  };
  const chosen = checkoutLines(basket);
  assert.deepEqual(chosen.map((line) => line.productId), ["lamp"]);
  assert.deepEqual(browserEstimate(chosen), {
    merchandise: "25.00",
    shipping: "0.00",
    tax: "0.00",
    shown: "25.00",
    currency: "USD",
  });
  assert.equal(quantityWithinStock(8, 3), 3);
});

test("an older browser cart is kept and a newer account cart replaces it", () => {
  const local = normalizeBasket([lamp]);
  assert.deepEqual(local.selected, ["lamp"]);
  assert.equal(reconcileBasket(local, null).dirty, true);
  const remote = reconcileBasket({ ...local, dirty: false }, {
    lines: [{ productId: "shirt", quantity: 2 }],
    saved: [],
    selected: ["shirt"],
    couponCode: "",
    updatedAt: "2026-12-16T00:00:00Z",
  });
  assert.equal(remote.lines[0].productId, "shirt");
  assert.equal(remote.lines[0].quantity, 2);
  assert.equal(remote.dirty, false);
  const dirty = reconcileBasket({ ...local, dirty: true }, {
    lines: [],
    updatedAt: "2026-12-16T00:00:00Z",
  });
  assert.equal(dirty.lines[0].productId, "lamp");
});
