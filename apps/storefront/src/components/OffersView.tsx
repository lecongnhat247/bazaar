"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { money } from "@/lib/money";
import type { OfferCatalog } from "@/lib/offers";
import styles from "@/app/shop.module.css";

export function OffersView() {
  const [catalog, setCatalog] = useState<OfferCatalog | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/offers", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          setMissing(true);
          return;
        }
        setCatalog((await response.json()) as OfferCatalog);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setMissing(true);
        }
      });
    return () => controller.abort();
  }, []);

  if (!catalog && !missing) {
    return (
      <section className={styles.page}>
        <p className={styles.kicker}>Offers</p>
        <h1 className={styles.title}>Loading offers.</h1>
      </section>
    );
  }

  if (!catalog) {
    return (
      <section className={styles.page}>
        <p className={styles.kicker}>Offers</p>
        <h1 className={styles.title}>Offers are unavailable.</h1>
      </section>
    );
  }

  const shipping = catalog.shipping;
  const currency = shipping?.currency ?? "USD";

  return (
    <section className={styles.page}>
      <p className={styles.kicker}>Offers</p>
      <h1 className={styles.title}>The server prices every offer.</h1>
      <p className={styles.lede}>
        A code or a flag is all the browser sends. A campaign price is not combined with a coupon or another offer.
      </p>
      <div className={styles.stack}>
        <article className={styles.panel}>
          <h2>Flash sale</h2>
          <p className={styles.muted}>The canvas tote campaign has its own quota, countdown, and waiting state.</p>
          <Link className={styles.button} href="/flash">Open the sale</Link>
        </article>
        <article className={styles.panel}>
          <h2>Coupon</h2>
          {(catalog.coupons ?? []).length === 0 ? <p className={styles.muted}>No public coupon is active.</p> : null}
          {(catalog.coupons ?? []).map((coupon) => (
            <p key={coupon.code}>
              <strong>{coupon.code}</strong>
              {" "}
              {coupon.discountType === "PERCENT" ? `${coupon.percent}%` : money(coupon.fixedAmount ?? 0, currency)}
              {Number(coupon.minSubtotal ?? 0) > 0 ? ` from ${money(coupon.minSubtotal ?? 0, currency)}` : ""}
              . Ends {new Date(coupon.endsAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.
            </p>
          ))}
          <p className={styles.muted}>Enter the code in the cart. The order service accepts or rejects it.</p>
        </article>
        <article className={styles.panel}>
          <h2>Automatic, limited-time, BOGO, and bundle</h2>
          {(catalog.offers ?? []).map((offer) => (
            <p key={offer.id}>
              <strong>{offer.name}</strong>
              {" "}
              {offer.kind === "AUTOMATIC" ? `${offer.percent}% off one product while the window is open.` : null}
              {offer.kind === "BOGO" ? `Buy ${offer.buyQuantity}, get one unit free.` : null}
              {offer.kind === "BUNDLE" ? `${offer.percent}% off when every product in the bundle is in the cart.` : null}
              {" "}
              <OfferLinks offer={offer} />
            </p>
          ))}
          <p className={styles.muted}>These apply on their own. A coupon replaces them. A flash-sale price replaces both.</p>
        </article>
        <article className={styles.panel}>
          <h2>Shipping providers and free shipping</h2>
          {(catalog.providers ?? []).map((provider) => (
            <p key={provider.code}>
              <strong>{provider.name}</strong>
              {" "}
              {money(provider.fee, provider.currency)}
              {provider.freeThreshold == null ? ". Pickup has no fee." : ` until the merchandise reaches ${money(provider.freeThreshold, provider.currency)}, then 0.`}
              {" "}
              Published window {provider.minDays}–{provider.maxDays} days.
            </p>
          ))}
          {(catalog.providers ?? []).length === 0 ? (
            <p>
              A flat shop fee of {money(shipping?.fee ?? 0, currency)} is added when the merchandise, after the server's discounts, is under {money(shipping?.freeThreshold ?? 0, currency)}.
            </p>
          ) : null}
          <p className={styles.muted}>Each seller still ships its own parcel. These rates are published by the shop. No carrier is asked for a quote. Tax stays 0.</p>
        </article>
        <article className={styles.panel}>
          <h2>Gift card</h2>
          {(catalog.giftCards ?? []).map((card) => (
            <p key={card.code}><strong>{card.code}</strong> balance {money(card.balance, card.currency)}</p>
          ))}
          <p className={styles.muted}>The cart sends the code. The server subtracts only the remaining balance and leaves one cent on the simulated card.</p>
        </article>
        <article className={styles.panel}>
          <h2>Points, tiers, and referrals</h2>
          <p className={styles.muted}>
            A confirmed order adds one point per whole dollar paid. Member starts at 0, Silver at 200, Gold at 500.
            Your referral code is on the account page. The first confirmed order that uses someone else's code adds 100 points to each side. No email is sent.
          </p>
          <Link className={styles.buttonQuiet} href="/account">Account</Link>
        </article>
        <article className={styles.panel}>
          <h2>Cart reminder, price drop, and back in stock</h2>
          <p className={styles.muted}>
            A cart that still has items shows a reminder in this browser. Saved items notice a lower price or a return to stock the next time this browser loads them. No email is sent.
          </p>
          <Link className={styles.buttonQuiet} href="/wishlist">Saved</Link>
        </article>
      </div>
    </section>
  );
}

function OfferLinks({ offer }: { offer: { productId?: string | null; bundleProductIds?: string[] } }) {
  const ids = offer.productId ? [offer.productId] : offer.bundleProductIds ?? [];
  return (
    <>
      {ids.map((id) => (
        <Link key={id} href={`/products/${id}`}> View</Link>
      ))}
    </>
  );
}
