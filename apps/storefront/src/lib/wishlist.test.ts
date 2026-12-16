import assert from "node:assert/strict";
import test from "node:test";
import {
  addFavorite,
  createList,
  decodeShare,
  deleteList,
  encodeShare,
  importShared,
  moveProduct,
  normalizeBook,
  observeWishlist,
  rememberSaved,
  toggleFavorite,
  toggleSaved,
  type Wishlist,
  type WishlistBook,
} from "./wishlist.ts";

const lamp = "8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1001";
const shirt = "8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1002";
const towel = "8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101b";

const saved: WishlistBook = { lists: [{ id: "saved", name: "Saved", productIds: [] }], activeId: "saved" };

test("a heart saves a product and a second press removes it", () => {
  const once = toggleSaved([], towel);
  assert.deepEqual(once, [towel]);
  assert.deepEqual(toggleSaved(once, towel), []);
  assert.deepEqual(rememberSaved(once, towel), once);
  assert.deepEqual(rememberSaved([], lamp), [lamp]);

  const added = toggleFavorite(saved, lamp);
  assert.equal(added.ok, true);
  if (!added.ok) {
    return;
  }
  assert.deepEqual(added.book.lists[0]?.productIds, [lamp]);
  const removed = toggleFavorite(added.book, lamp.toUpperCase());
  assert.equal(removed.ok, true);
  if (removed.ok) {
    assert.deepEqual(removed.book.lists[0]?.productIds, []);
  }
});

test("an older saved list becomes the Saved wishlist", () => {
  const book = normalizeBook([lamp, "not-an-id", lamp]);
  assert.equal(book.lists[0]?.name, "Saved");
  assert.deepEqual(book.lists[0]?.productIds, [lamp]);
});

test("a shopper can keep five lists and move a product", () => {
  let book = saved;
  for (let index = 0; index < 4; index += 1) {
    const created = createList(book, `Gifts ${index}`, `22222222-2222-4222-8222-22222222222${index}`);
    assert.equal(created.ok, true);
    if (created.ok) {
      book = created.book;
    }
  }
  assert.equal(createList(book, "Extra", "33333333-3333-4333-8333-333333333333").ok, false);
  const withLamp = addFavorite({ ...book, activeId: "saved" }, lamp);
  assert.equal(withLamp.ok, true);
  if (!withLamp.ok) {
    return;
  }
  const moved = moveProduct(withLamp.book, lamp, book.activeId);
  assert.deepEqual(moved.lists.find((list) => list.id === book.activeId)?.productIds, [lamp]);
  assert.equal(deleteList(moved, "saved").lists.some((list) => list.id === "saved"), false);
});

test("a shared link round-trips the list and a copy skips products already saved", () => {
  const list: Wishlist = { id: "saved", name: "Home", productIds: [lamp, shirt] };
  const decoded = decodeShare(encodeShare(list));
  assert.deepEqual(decoded, { name: "Home", productIds: [lamp, shirt] });
  assert.equal(decodeShare("%%%"), null);

  const existing = addFavorite(saved, lamp);
  assert.equal(existing.ok, true);
  if (!existing.ok || !decoded) {
    return;
  }
  const imported = importShared(existing.book, decoded.name, decoded.productIds, "44444444-4444-4444-8444-444444444444");
  const copy = imported.lists.find((item) => item.name === "Home");
  assert.deepEqual(copy?.productIds, [shirt]);
});

test("a sale or a restock is noticed only after the product was seen the other way", () => {
  const row = { productId: lamp, name: "Desk lamp", price: "25.00", onSale: true, available: 4 };
  const first = observeWishlist([lamp], {}, [row]);
  assert.deepEqual(first.notices, []);

  const sale = observeWishlist([lamp], { [lamp]: { price: "32.00", onSale: false, available: 4 } }, [row]);
  assert.equal(sale.notices[0]?.kind, "sale");

  const restock = observeWishlist(
    [lamp],
    { [lamp]: { price: "25.00", onSale: true, available: 0 } },
    [{ ...row, onSale: true, available: 4 }],
  );
  assert.equal(restock.notices[0]?.kind, "stock");

  const unknown = observeWishlist(
    [lamp],
    { [lamp]: { price: "25.00", onSale: false, available: 0 } },
    [{ ...row, onSale: false, available: null }],
  );
  assert.deepEqual(unknown.notices, []);
  assert.equal(unknown.seen[lamp]?.available, 0);
});
