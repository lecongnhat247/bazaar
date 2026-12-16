import assert from "node:assert/strict";
import test from "node:test";
import { addAddress, normalizePreferences, preferAddress, rememberProduct, removeAddress, type Address } from "./account.ts";

const home: Address = {
  id: "11111111-1111-4111-8111-111111111111",
  label: "Home",
  recipient: "Local Customer",
  line1: "1 Market Street",
  city: "Da Nang",
  region: "",
  postalCode: "",
  country: "Vietnam",
  preferred: true,
};

test("the first saved address is preferred and a sixth address is refused", () => {
  const first = addAddress([], {
    label: " Home ",
    recipient: "Local Customer",
    line1: "1 Market Street",
    city: "Da Nang",
    region: "",
    postalCode: "",
    country: "Vietnam",
  });
  assert.equal(first.ok, true);
  if (!first.ok) {
    return;
  }
  assert.equal(first.addresses[0]?.preferred, true);
  assert.equal(first.addresses[0]?.label, "Home");

  let current = first.addresses;
  for (let index = 0; index < 4; index += 1) {
    const added = addAddress(current, {
      label: `Place ${index}`,
      recipient: "Local Customer",
      line1: "1 Market Street",
      city: "Da Nang",
      region: "",
      postalCode: "",
      country: "Vietnam",
    });
    assert.equal(added.ok, true);
    if (added.ok) {
      current = added.addresses;
    }
  }
  const sixth = addAddress(current, {
    label: "Extra",
    recipient: "Local Customer",
    line1: "1 Market Street",
    city: "Da Nang",
    region: "",
    postalCode: "",
    country: "Vietnam",
  });
  assert.deepEqual(sixth, { ok: false, reason: "Five addresses is the limit on this browser." });
});

test("removing the preferred address promotes the next one", () => {
  const work: Address = { ...home, id: "22222222-2222-4222-8222-222222222222", label: "Work", preferred: false };
  const remaining = removeAddress([home, work], home.id);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0]?.preferred, true);
  assert.deepEqual(preferAddress([home, work], work.id).map((address) => address.preferred), [false, true]);
});

test("a viewed product moves to the front and drops junk", () => {
  const lamp = { id: "lamp", name: "Desk lamp", price: "25.00", currency: "usd", image: "/media/desk-lamp.svg" };
  const shirt = { id: "shirt", name: "Shirt", price: "19.50", currency: "USD" };
  const once = rememberProduct([], lamp);
  const twice = rememberProduct(rememberProduct(once, shirt), { ...lamp, name: "Desk lamp again" });
  assert.deepEqual(twice.map((item) => item.id), ["lamp", "shirt"]);
  assert.equal(twice[0]?.name, "Desk lamp again");
  assert.equal(twice[0]?.currency, "USD");
  assert.equal(rememberProduct([], { ...lamp, image: "https://evil.example/a.svg" })[0]?.image, undefined);
});

test("a shopping preference keeps one category id", () => {
  assert.deepEqual(normalizePreferences({ categoryId: "  home  " }), { categoryId: "home" });
  assert.deepEqual(normalizePreferences({ categoryId: "x".repeat(81) }), { categoryId: "" });
  assert.deepEqual(normalizePreferences(null), { categoryId: "" });
});
