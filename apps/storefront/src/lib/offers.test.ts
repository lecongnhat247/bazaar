import assert from "node:assert/strict";
import test from "node:test";
import { shippingCents, tierName } from "./offers.ts";

test("the flat fee drops once the merchandise reaches the threshold", () => {
  assert.equal(shippingCents(3999, 500, 4000), 500);
  assert.equal(shippingCents(4000, 500, 4000), 0);
  assert.equal(shippingCents(0, 500, 4000), 0);
});

test("lifetime points map to a tier name", () => {
  assert.equal(tierName("MEMBER"), "Member");
  assert.equal(tierName("SILVER"), "Silver");
  assert.equal(tierName("GOLD"), "Gold");
  assert.equal(tierName(null), "Member");
});
