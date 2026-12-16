import assert from "node:assert/strict";
import test from "node:test";
import { rememberSaved, toggleSaved } from "./wishlist.ts";

test("a heart saves a product and a second press removes it", () => {
  const saved = toggleSaved([], "towel");
  assert.deepEqual(saved, ["towel"]);
  assert.deepEqual(toggleSaved(saved, "towel"), []);
  assert.deepEqual(rememberSaved(saved, "towel"), saved);
  assert.deepEqual(rememberSaved([], "lamp"), ["lamp"]);
});
