export type ShippingProvider = {
  code: string;
  name: string;
  fee: number | string;
  freeThreshold?: number | string | null;
  minDays: number;
  maxDays: number;
  currency: string;
};

export type OfferCatalog = {
  coupons?: CouponCard[];
  offers?: ShopOffer[];
  shipping?: { fee?: number | string; freeThreshold?: number | string; currency?: string };
  giftCards?: { code: string; balance: number | string; currency: string }[];
  providers?: ShippingProvider[];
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

const SHIPPING_KEY = "bazaar-shipping";
const PAYMENT_KEY = "bazaar-payment-method";

export function readProvider(): string {
  if (typeof window === "undefined") {
    return "shop-desk";
  }
  const value = window.sessionStorage.getItem(SHIPPING_KEY);
  return value === "local-courier" || value === "pickup" ? value : "shop-desk";
}

export function writeProvider(code: string): void {
  window.sessionStorage.setItem(SHIPPING_KEY, code);
}

export function readPaymentMethod(): string {
  if (typeof window === "undefined") {
    return "CARD";
  }
  const value = window.sessionStorage.getItem(PAYMENT_KEY);
  return value === "WALLET" || value === "BANK_TRANSFER" || value === "COD" ? value : "CARD";
}

export function writePaymentMethod(method: string): void {
  window.sessionStorage.setItem(PAYMENT_KEY, method);
}

export function providerFeeCents(provider: ShippingProvider | undefined, merchandiseCents: number): number {
  if (!provider) {
    return 0;
  }
  const fee = Math.round(Number(provider.fee) * 100);
  const threshold = provider.freeThreshold == null || provider.freeThreshold === ""
    ? null
    : Math.round(Number(provider.freeThreshold) * 100);
  if (threshold != null && merchandiseCents >= threshold) {
    return 0;
  }
  return fee;
}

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
