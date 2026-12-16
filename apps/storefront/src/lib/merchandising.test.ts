import assert from "node:assert/strict";
import test from "node:test";
import { discountPercent, stockLabel, stockLevel } from "./merchandising.ts";

test("a higher original price becomes a rounded percent", () => {
  assert.equal(discountPercent(25, 32), 22);
  assert.equal(discountPercent("11.00", "15.00"), 27);
  assert.equal(discountPercent(18, 18), null);
  assert.equal(discountPercent(20, null), null);
});

test("stock bands follow the available quantity", () => {
  assert.equal(stockLevel(0), "out");
  assert.equal(stockLevel(5), "low");
  assert.equal(stockLevel(6), "in");
  assert.equal(stockLabel("low"), "Low stock");
});
