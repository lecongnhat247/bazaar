"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SearchBox } from "@/components/SearchBox";
import { useShop } from "@/components/ShopProvider";
import { cartCount } from "@/lib/cart";
import { getNoticeSnapshot, getServerNotices, subscribeNotices } from "@/lib/wishlist";
import { useCart } from "@/components/CartProvider";
import styles from "./shell.module.css";

type Session = { authenticated: boolean; name?: string };

export function SiteHeader() {
  const cart = useCart();
  const shop = useShop();
  const [session, setSession] = useState<Session>({ authenticated: false });

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/session", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json() as Promise<Session>)
      .then(setSession)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const count = cartCount(cart.lines);
  const notices = useSyncExternalStore(subscribeNotices, getNoticeSnapshot, getServerNotices);

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link className={styles.brand} href="/" onClick={() => shop.reset()}>
          BAZAAR
        </Link>
        <div className={styles.headerSearch}>
          <SearchBox query={shop.query} onQuery={shop.setQuery} />
        </div>
        <nav className={styles.tools} aria-label="Account">
          <Link href="/wishlist">Saved{notices.length > 0 ? ` (${notices.length})` : ""}</Link>
          <Link href="/account">Account</Link>
          <Link href="/cart">Cart{count > 0 ? ` (${count})` : ""}</Link>
          {session.authenticated ? (
            <a href="/api/auth/logout">Sign out{session.name ? ` ${session.name}` : ""}</a>
          ) : (
            <Link href="/login">Sign in</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
