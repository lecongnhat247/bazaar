"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "@/components/CartProvider";
import styles from "./shell.module.css";

const KEY = "bazaar-cart-reminder";

export function CartReminder() {
  const cart = useCart();
  const pathname = usePathname();
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    setHidden(window.sessionStorage.getItem(KEY) === "hidden");
  }, []);

  if (hidden || cart.lines.length === 0 || pathname.startsWith("/cart") || pathname.startsWith("/checkout")) {
    return null;
  }

  return (
    <p className={styles.reminder}>
      Your cart still has {cart.lines.length} {cart.lines.length === 1 ? "item" : "items"}.{" "}
      <Link href="/cart">Return to cart</Link>
      <button
        type="button"
        onClick={() => {
          window.sessionStorage.setItem(KEY, "hidden");
          setHidden(true);
        }}
      >
        Dismiss
      </button>
      <span>This reminder stays in this browser. No email is sent.</span>
    </p>
  );
}
