import assert from "node:assert/strict";
import test from "node:test";
import { answerShopper, bestMatch, budgetCap, catalogQuery, plan, speak, withinBudget, type AssistantProduct } from "./assistant.ts";

const tote: AssistantProduct = {
  id: "tote",
  name: "Canvas tote",
  price: "18.00",
  currency: "USD",
  description: "A heavy canvas bag with two shoulder straps and an open top.",
  rating: "4.3",
  reviewCount: 15,
  attributes: { material: "canvas", color: "sand", size: "one" },
};

const scarf: AssistantProduct = {
  id: "scarf",
  name: "Wool scarf",
  price: 22,
  currency: "USD",
  rating: "4.5",
  reviewCount: 22,
  attributes: { material: "wool", color: "rust" },
};

const lamp: AssistantProduct = {
  id: "lamp",
  name: "Desk lamp",
  price: 25,
  currency: "USD",
  attributes: { color: "white" },
};

test("a budget request drops the word recommend and keeps the cap", () => {
  const next = plan("Recommend a bag under $30", false);
  assert.equal(next.type, "budget");
  if (next.type === "budget") {
    assert.equal(next.cap, 30);
    assert.match(next.query, /bag under \$30/i);
    assert.doesNotMatch(next.query, /recommend/i);
  }
  assert.equal(catalogQuery("Recommend products under $30"), "under $30");
  assert.equal(budgetCap("within $20"), 20);
});

test("products over the budget are left out", () => {
  const picks = withinBudget([lamp, tote, scarf], 20);
  assert.deepEqual(picks.map((product) => product.name), ["Canvas tote"]);
});

test("two named products are compared from their catalog fields", () => {
  const reply = speak({ type: "compare", left: "Canvas tote", right: "Wool scarf" }, [tote, scarf], []);
  assert.match(reply.text, /Canvas tote: 18\.00 USD, color sand, material canvas/);
  assert.match(reply.text, /Wool scarf: 22\.00 USD, color rust, material wool/);
  assert.match(reply.text, /Canvas tote has the lower catalog price/);
});

test("a color question keeps the product name", () => {
  const next = plan("what color is the Canvas tote", false);
  assert.equal(next.type, "question");
  if (next.type === "question") {
    assert.equal(next.field, "color");
    assert.equal(next.name, "Canvas tote");
  }
});

test("a material question answers only the stored attribute", () => {
  const reply = speak({ type: "question", name: "Canvas tote", field: "material" }, [tote], []);
  assert.equal(reply.text, "Canvas tote material is canvas.");
  const missing = speak({ type: "question", name: "Desk lamp", field: "material" }, [lamp], []);
  assert.equal(missing.text, "The catalog does not list a material for Desk lamp.");
});

test("variant help says the product is one catalog item", () => {
  const reply = speak({ type: "variants", name: "Canvas tote" }, [tote], []);
  assert.match(reply.text, /one catalog item/);
  assert.match(reply.text, /color sand/);
  assert.match(reply.text, /no second variant/);
});

test("compare them uses the previous matches", async () => {
  const reply = await answerShopper("compare them", [tote, scarf], async () => {
    throw new Error("catalog should not be called");
  });
  assert.match(reply.text, /lower catalog price/);
  assert.equal(bestMatch("it", [tote]).name, "Canvas tote");
});
