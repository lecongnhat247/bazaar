import assert from "node:assert/strict";
import test from "node:test";
import { remember, splitHighlight } from "./search.ts";

test("a recent search stays first and is not stored twice", () => {
  const once = remember([], "wool");
  const again = remember(remember(once, "Home"), "Wool");
  assert.deepEqual(again, ["Wool", "Home"]);
  assert.equal(remember(["wool"], "w").length, 1);
});

test("the matching letters stay in their original case", () => {
  assert.deepEqual(splitHighlight("Wool blanket", "wool"), [
    { text: "Wool", match: true },
    { text: " blanket", match: false },
  ]);
  assert.deepEqual(splitHighlight("Oak tray", ""), [{ text: "Oak tray", match: false }]);
});
