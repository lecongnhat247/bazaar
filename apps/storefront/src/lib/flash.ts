export type FlashCampaign = {
  id: string;
  productId: string;
  price: number | string;
  currency: string;
  status: string;
  quota: number;
  remaining: number;
  perCustomerLimit: number;
  startsAt: string;
  endsAt: string;
};

export type Room = "waiting" | "open" | "queued" | "won" | "soldout" | "limited";

const WON = new Set(["CONFIRMED"]);
const LOST = new Set(["FAILED", "CANCELLED", "PAYMENT_FAILED"]);
const QUEUED = new Set([
  "PENDING_INVENTORY",
  "PENDING_PAYMENT",
  "PENDING_INVENTORY_COMMIT",
  "COMPENSATING",
]);

export function roomOf(input: {
  status: string;
  remaining: number;
  startsAt: string;
  endsAt: string;
  now: number;
  orderStatus?: string | null;
  rateLimited?: boolean;
}): Room {
  if (input.orderStatus && WON.has(input.orderStatus)) {
    return "won";
  }
  if (input.orderStatus && LOST.has(input.orderStatus) && input.remaining <= 0) {
    return "soldout";
  }
  if (input.orderStatus && QUEUED.has(input.orderStatus)) {
    return "queued";
  }
  if (input.rateLimited) {
    return "limited";
  }
  const start = Date.parse(input.startsAt);
  const end = Date.parse(input.endsAt);
  if (input.status === "ENDED" || input.status === "CANCELLED" || input.remaining <= 0 || (Number.isFinite(end) && input.now >= end)) {
    return "soldout";
  }
  if (input.status === "SCHEDULED" || (Number.isFinite(start) && input.now < start)) {
    return "waiting";
  }
  if (input.status === "ACTIVE") {
    return "open";
  }
  return "waiting";
}

export function countdownParts(targetIso: string, now: number): { hours: number; minutes: number; seconds: number } {
  const target = Date.parse(targetIso);
  const delta = Number.isFinite(target) ? Math.max(0, target - now) : 0;
  const total = Math.floor(delta / 1000);
  return {
    hours: Math.floor(total / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

export function clockText(value: number): string {
  return String(value).padStart(2, "0");
}

export function pickCampaign(campaigns: FlashCampaign[]): FlashCampaign | null {
  return campaigns.find((campaign) => campaign.status === "ACTIVE")
    ?? campaigns.find((campaign) => campaign.status === "SCHEDULED")
    ?? null;
}
