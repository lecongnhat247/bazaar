import assert from "node:assert/strict";
import test from "node:test";
import { brandCounts, discountPercent, matchesAvailability, matchesBrand, matchesDiscount, matchesRating, stockLabel, stockLevel } from "./merchandising.ts";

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

const scarf = { id: "1", brand: "Northloom", price: 22, compareAtPrice: null, rating: 4.5 };
const blanket = { id: "2", brand: "Northloom", price: 68, compareAtPrice: 85, rating: 4.8 };
const towel = { id: "3", brand: "Plaincloth", price: 11, compareAtPrice: 15, rating: 4.1 };

test("brand, rating, and discount filters combine", () => {
  const matched = [scarf, blanket, towel].filter((product) =>
    matchesBrand(product, ["Northloom"]) && matchesRating(product, 4.5) && matchesDiscount(product, true));
  assert.deepEqual(matched.map((product) => product.id), ["2"]);
});

test("brand counts keep a selected brand that is absent from the list", () => {
  assert.deepEqual(brandCounts([scarf, blanket], ["Plaincloth"]), [
    { name: "Northloom", count: 2 },
    { name: "Plaincloth", count: 0 },
  ]);
});

test("availability matches any selected stock band", () => {
  assert.equal(matchesAvailability("low", ["in", "low"]), true);
  assert.equal(matchesAvailability("out", ["in"]), false);
  assert.equal(matchesAvailability(null, []), true);
});
