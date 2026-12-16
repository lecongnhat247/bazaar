import assert from "node:assert/strict";
import test from "node:test";
import { pageSlice, parseShopQuery, writeShopQuery } from "./shop-query.ts";

test("turning the page keeps the search and the other filters", () => {
  const current = new URLSearchParams("q=wool&brand=Northloom&rating=4&sale=1&size=24&utm=ad");
  const shop = parseShopQuery(current);
  const next = writeShopQuery(current, { ...shop, page: 1 });
  assert.equal(next.get("q"), "wool");
  assert.equal(next.get("brand"), "Northloom");
  assert.equal(next.get("rating"), "4");
  assert.equal(next.get("sale"), "1");
  assert.equal(next.get("size"), "24");
  assert.equal(next.get("page"), "2");
  assert.equal(next.get("utm"), "ad");
});

test("page size is 12, 24, or 48 and a short page stays inside the list", () => {
  const items = Array.from({ length: 30 }, (_, index) => index);
  assert.equal(pageSlice(items, 0, 12).totalPages, 3);
  assert.equal(pageSlice(items, 0, 24).items.length, 24);
  assert.equal(pageSlice(items, 0, 48).totalPages, 1);
  assert.deepEqual(pageSlice(items, 9, 24).items, items.slice(24));
  assert.equal(pageSlice(items, 0, 8).items.length, 12);
});
