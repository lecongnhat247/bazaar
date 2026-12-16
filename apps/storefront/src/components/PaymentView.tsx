"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import { checkoutLines } from "@/lib/cart";
import { readExtras, readPaymentMethod, readProvider, writePaymentMethod, writeProvider } from "@/lib/offers";
import styles from "@/app/shop.module.css";

export function PaymentView() {
  const cart = useCart();
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"SUCCESS" | "FAILURE" | null>(null);
  const [method, setMethod] = useState("CARD");
  const [provider, setProvider] = useState("shop-desk");
  const lines = checkoutLines(cart);
  const couponCode = cart.coupon.trim();
  const extras = readExtras();

  useEffect(() => {
    setMethod(readPaymentMethod());
    setProvider(readProvider());
  }, []);

  async function pay(outcome: "SUCCESS" | "FAILURE") {
    setError("");
    setPending(outcome);
    const chosen = method === "COD" ? "SUCCESS" : outcome;
    const fingerprint = lines.map((line) => `${line.productId}:${line.quantity}`).join(",")
      + `|${couponCode.toUpperCase()}|${extras.giftCard.trim().toUpperCase()}|${extras.usePoints ? "points" : ""}|${extras.referral.trim().toUpperCase()}|${method}|${provider}`;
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
          outcome: chosen,
          paymentMethod: method,
          shippingProvider: provider,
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
        The local gateway records the method you choose. It does not call a card network, a wallet, or a bank. Repeating this payment sends the same Idempotency-Key and returns the original order.
      </p>
      <div className={styles.stack}>
        <label>
          Payment method
          <select className={styles.select} aria-label="Payment method" value={method} onChange={(event) => { setMethod(event.target.value); writePaymentMethod(event.target.value); }}>
            <option value="CARD">Credit or debit card</option>
            <option value="WALLET">Digital wallet</option>
            <option value="BANK_TRANSFER">Bank transfer</option>
            <option value="COD">Cash on delivery</option>
          </select>
        </label>
        <label>
          Shipping
          <select className={styles.select} aria-label="Shipping provider" value={provider} onChange={(event) => { setProvider(event.target.value); writeProvider(event.target.value); }}>
            <option value="shop-desk">Shop desk</option>
            <option value="local-courier">Local courier</option>
            <option value="pickup">Store pickup</option>
          </select>
        </label>
      </div>
      <p className={styles.muted}>
        {method === "COD"
          ? "Cash is collected when the parcel arrives. The gateway records the amount and does not charge a card."
          : method === "BANK_TRANSFER"
            ? "A transfer is recorded only inside this shop. No bank is contacted. A failed result means the transfer was not recorded."
            : method === "WALLET"
              ? "The wallet is a label on the simulated gateway. No wallet provider is connected."
              : "The card is a label on the simulated gateway. No card number is collected."}
        {" "}Shop desk is 5.00 USD until 40.00, Local courier is 8.00 USD until 75.00, and Store pickup is 0. The server decides the fee and the delivery window.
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
          {pending === "SUCCESS" ? "Paying…" : method === "COD" ? "Place cash order" : "Record success"}
        </button>
        {method === "COD" ? null : (
          <button className={styles.buttonQuiet} type="button" disabled={pending !== null} onClick={() => void pay("FAILURE")}>
            {pending === "FAILURE" ? "Paying…" : "Record failure"}
          </button>
        )}
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
    </section>
  );
}
