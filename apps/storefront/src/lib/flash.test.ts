import assert from "node:assert/strict";
import test from "node:test";
import { countdownParts, pickCampaign, roomOf, type FlashCampaign } from "./flash.ts";

const sale: FlashCampaign = {
  id: "8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d3035",
  productId: "8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1035",
  price: "9.00",
  currency: "USD",
  status: "ACTIVE",
  quota: 100,
  remaining: 100,
  perCustomerLimit: 1,
  startsAt: "2026-12-16T02:00:00Z",
  endsAt: "2026-12-18T02:00:00Z",
};

test("the room waits before the sale, then opens, then sells out", () => {
  const before = Date.parse("2026-12-16T01:00:00Z");
  assert.equal(roomOf({ ...sale, status: "SCHEDULED", now: before }), "waiting");
  assert.equal(roomOf({ ...sale, now: Date.parse("2026-12-16T03:00:00Z") }), "open");
  assert.equal(roomOf({ ...sale, remaining: 0, now: Date.parse("2026-12-16T03:00:00Z") }), "soldout");
  assert.equal(roomOf({ ...sale, now: Date.parse("2026-12-18T02:00:00Z") }), "soldout");
});

test("a queued order waits, a confirmed order wins, and a failed order is sold out", () => {
  const now = Date.parse("2026-12-16T03:00:00Z");
  assert.equal(roomOf({ ...sale, now, orderStatus: "PENDING_INVENTORY" }), "queued");
  assert.equal(roomOf({ ...sale, now, orderStatus: "CONFIRMED" }), "won");
  assert.equal(roomOf({ ...sale, now, remaining: 0, orderStatus: "FAILED" }), "soldout");
  assert.equal(roomOf({ ...sale, now, orderStatus: "FAILED" }), "open");
  assert.equal(roomOf({ ...sale, now, rateLimited: true }), "limited");
});

test("the countdown is the time left, and an open sale is preferred", () => {
  const parts = countdownParts(sale.endsAt, Date.parse("2026-12-18T01:00:00Z"));
  assert.deepEqual(parts, { hours: 1, minutes: 0, seconds: 0 });
  const later = { ...sale, id: "later", status: "SCHEDULED", remaining: 4 };
  assert.equal(pickCampaign([later, sale])?.id, sale.id);
});
