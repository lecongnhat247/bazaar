export type OfferCatalog = {
  coupons?: CouponCard[];
  offers?: ShopOffer[];
  shipping?: { fee?: number | string; freeThreshold?: number | string; currency?: string };
  giftCards?: { code: string; balance: number | string; currency: string }[];
};

export type CouponCard = {
  code: string;
  discountType: string;
  percent?: number | string | null;
  fixedAmount?: number | string | null;
  minSubtotal?: number | string | null;
  endsAt: string;
};

export type ShopOffer = {
  id: string;
  name: string;
  kind: string;
  productId?: string | null;
  bundleProductIds?: string[];
  percent?: number | string | null;
  buyQuantity?: number | null;
  endsAt: string;
};

export function shippingCents(merchandiseCents: number, feeCents: number, thresholdCents: number): number {
  if (merchandiseCents <= 0) {
    return 0;
  }
  return merchandiseCents >= thresholdCents ? 0 : feeCents;
}

export type OfferExtras = { giftCard: string; usePoints: boolean; referral: string };

const EXTRAS = "bazaar-offer-extras";

export function readExtras(): OfferExtras {
  if (typeof window === "undefined") {
    return { giftCard: "", usePoints: false, referral: "" };
  }
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(EXTRAS) ?? "") as Partial<OfferExtras>;
    return {
      giftCard: typeof parsed.giftCard === "string" ? parsed.giftCard.slice(0, 40) : "",
      usePoints: parsed.usePoints === true,
      referral: typeof parsed.referral === "string" ? parsed.referral.slice(0, 40) : "",
    };
  } catch {
    return { giftCard: "", usePoints: false, referral: "" };
  }
}

export function writeExtras(next: OfferExtras): void {
  window.sessionStorage.setItem(EXTRAS, JSON.stringify({
    giftCard: next.giftCard.slice(0, 40),
    usePoints: next.usePoints,
    referral: next.referral.slice(0, 40),
  }));
}

export function tierName(tier: string | null | undefined): string {
  if (tier === "GOLD") {
    return "Gold";
  }
  if (tier === "SILVER") {
    return "Silver";
  }
  return "Member";
}
