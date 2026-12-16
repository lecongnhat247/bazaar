import assert from "node:assert/strict";
import test from "node:test";
import { clampQuantity, deliveryWindow, formatDay, specificationRows, variantFacts } from "./product-page.ts";

test("size, color, and material come from the stored attributes", () => {
  const facts = variantFacts({ Color: "Rust", material: "wool", size: "140 x 200 cm", use: "sofa" });
  assert.deepEqual(facts.map((fact) => fact.key), ["size", "color", "material"]);
  assert.equal(facts[1].value, "Rust");
  assert.equal(specificationRows({ use: "sofa", color: "rust" }).map((row) => row.label).join(","), "Color,Use");
});

test("quantity stays inside the available stock", () => {
  assert.equal(clampQuantity(4, 3), 3);
  assert.equal(clampQuantity(4, null), 4);
  assert.equal(clampQuantity(200, 50), 50);
  assert.equal(clampQuantity(0, 10), 1);
  assert.equal(clampQuantity(2, 0), 1);
});

test("delivery skips weekends after two handling days", () => {
  const friday = new Date(Date.UTC(2026, 11, 18));
  const arrival = deliveryWindow(friday);
  assert.equal(formatDay(arrival.from, "UTC"), "Tue 29 Dec");
  assert.equal(formatDay(arrival.to, "UTC"), "Thu 31 Dec");
});
