"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import { checkoutLines } from "@/lib/cart";
import { readExtras } from "@/lib/offers";
import styles from "@/app/shop.module.css";

export function PaymentView() {
  const cart = useCart();
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"SUCCESS" | "FAILURE" | null>(null);
  const lines = checkoutLines(cart);
  const couponCode = cart.coupon.trim();
  const extras = readExtras();

  async function pay(outcome: "SUCCESS" | "FAILURE") {
    setError("");
    setPending(outcome);
    const fingerprint = lines.map((line) => `${line.productId}:${line.quantity}`).join(",")
      + `|${couponCode.toUpperCase()}|${extras.giftCard.trim().toUpperCase()}|${extras.usePoints ? "points" : ""}|${extras.referral.trim().toUpperCase()}`;
    const stored = window.sessionStorage.getItem("bazaar-checkout");
    const parsed = stored ? JSON.parse(stored) as { key?: string; fingerprint?: string } : {};
    const key = parsed.fingerprint === fingerprint && parsed.key ? parsed.key : crypto.randomUUID();
    window.sessionStorage.setItem("bazaar-checkout", JSON.stringify({ key, fingerprint, outcome }));
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key,
        },
        body: JSON.stringify({
          outcome,
          items: lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
          // Only the code is sent. The order service decides whether it applies and how much it takes off.
          ...(couponCode ? { couponCode } : {}),
          ...(extras.giftCard.trim() ? { giftCardCode: extras.giftCard.trim() } : {}),
          ...(extras.usePoints ? { usePoints: true } : {}),
          ...(extras.referral.trim() ? { referralCode: extras.referral.trim() } : {}),
        }),
      });
      const body = (await response.json()) as { id?: string; error?: string };
      if (response.status === 401) {
        router.push("/api/auth/login?return=/checkout/payment");
        return;
      }
      if (!response.ok || !body.id) {
        setError(body.error ?? "Checkout did not complete.");
        setPending(null);
        return;
      }
      cart.finishCheckout();
      window.sessionStorage.removeItem("bazaar-checkout");
      router.push(`/orders/${body.id}`);
    } catch {
      setError("Checkout did not complete. Retry keeps the same attempt.");
      setPending(null);
    }
  }

  if (lines.length === 0) {
    return (
      <section className={styles.page}>
        <h1 className={styles.title}>The cart is empty.</h1>
        <Link className={styles.button} href="/">Browse the shop</Link>
      </section>
    );
  }

  return (
    <section className={styles.page}>
      <p className={styles.kicker}>Payment simulation</p>
      <h1 className={styles.title}>No card is charged.</h1>
      <p className={styles.lede}>
        The order is saved immediately. Success or failure finishes in the background. Open the order and refresh to see the result.
      </p>
      <p>
        <label>
          Coupon code (optional){" "}
          <input
            className={styles.input}
            value={cart.coupon}
            maxLength={40}
            autoComplete="off"
            aria-label="Coupon code"
            onChange={(event) => cart.setCoupon(event.target.value)}
          />
        </label>
      </p>
      <p className={styles.muted}>The discount is calculated when the order is created. If the code does not apply you will see why and no order is made.</p>
      <div className={styles.actions}>
        <button className={styles.button} type="button" disabled={pending !== null} onClick={() => void pay("SUCCESS")}>
          {pending === "SUCCESS" ? "Paying…" : "Simulate success"}
        </button>
        <button className={styles.buttonQuiet} type="button" disabled={pending !== null} onClick={() => void pay("FAILURE")}>
          {pending === "FAILURE" ? "Paying…" : "Simulate failure"}
        </button>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
    </section>
  );
}
