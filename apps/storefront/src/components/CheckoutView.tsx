"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useCart } from "@/components/CartProvider";
import { getAddressSnapshot, getServerAddresses, subscribeAddresses } from "@/lib/account";
import { browserEstimate, checkoutLines } from "@/lib/cart";
import { money } from "@/lib/money";
import styles from "@/app/shop.module.css";

export function CheckoutView() {
  const cart = useCart();
  const addresses = useSyncExternalStore(subscribeAddresses, getAddressSnapshot, getServerAddresses);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [guest, setGuest] = useState(false);
  const lines = checkoutLines(cart);
  const total = browserEstimate(lines);
  const address = addresses.find((item) => item.preferred) ?? addresses[0];

  useEffect(() => {
    void fetch("/api/session", { cache: "no-store" })
      .then((response) => response.json() as Promise<{ authenticated: boolean; guest?: boolean }>)
      .then((body) => {
        setAuthenticated(body.authenticated);
        setGuest(Boolean(body.guest));
      })
      .catch(() => setAuthenticated(false));
  }, []);

  async function continueAsGuest() {
    const response = await fetch("/api/auth/guest", { method: "POST" });
    if (response.ok) {
      setGuest(true);
    }
  }

  if (lines.length === 0) {
    return (
      <section className={styles.page}>
        <h1 className={styles.title}>Nothing to check out.</h1>
        <Link className={styles.button} href="/cart">Back to cart</Link>
      </section>
    );
  }

  return (
    <section className={styles.page}>
      <p className={styles.kicker}>Checkout</p>
      <h1 className={styles.title}>Review the cart.</h1>
      <div className={styles.panel}>
        {lines.map((line) => (
          <div key={line.productId} className={styles.line}>
            <span>{line.name} × {line.quantity}</span>
            <span>{money(line.unitPrice, line.currency)}</span>
          </div>
        ))}
        {total ? <p className={styles.muted}>Browser merchandise {money(total.shown, total.currency)}. The server prices the shipping provider, coupons, offers, points, and gift cards{cart.coupon.trim() ? `, including coupon ${cart.coupon.trim()}` : ""}. Tax is 0. No carrier is booked. An order with more than one seller is split into one parcel each.</p> : null}
        {address ? <p className={styles.muted}>Preferred address: {address.recipient}, {address.line1}, {address.city}, {address.country}. Saved in this browser. No carrier is booked.</p> : null}
        {authenticated === null ? <p className={styles.muted}>Checking your session…</p> : null}
        {authenticated === false ? (
          <div className={styles.chips}>
            <Link className={styles.button} href="/login?return=/checkout">Sign in</Link>
            {guest ? null : <button className={styles.buttonQuiet} type="button" onClick={() => void continueAsGuest()}>Continue as guest</button>}
          </div>
        ) : null}
        {authenticated === false && guest ? <p className={styles.muted}>Guest checkout uses this browser only. The server still prices the order. The total on this page is not sent.</p> : null}
        {authenticated || guest ? (
          <Link className={styles.button} href="/checkout/payment">Choose a payment result</Link>
        ) : null}
      </div>
    </section>
  );
}
