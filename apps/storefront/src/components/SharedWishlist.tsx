"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { money } from "@/lib/money";
import { decodeShare, getServerWishlistBook, getWishlistBookSnapshot, importShared, saveWishlistBook, subscribeWishlist } from "@/lib/wishlist";
import styles from "@/app/shop.module.css";

type CatalogProduct = {
  id: string;
  name: string;
  price: number | string;
  currency: string;
};

export function SharedWishlist() {
  const params = useSearchParams();
  const encoded = params.get("d") ?? "";
  const shared = decodeShare(encoded);
  const book = useSyncExternalStore(subscribeWishlist, getWishlistBookSnapshot, getServerWishlistBook);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const parsed = decodeShare(encoded);
    if (!parsed) {
      return;
    }
    const controller = new AbortController();
    void Promise.all(parsed.productIds.map(async (id) => {
      const response = await fetch(`/api/products/${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal });
      return response.ok ? (await response.json()) as CatalogProduct : null;
    }))
      .then((rows) => {
        if (!controller.signal.aborted) {
          setProducts(rows.filter((row): row is CatalogProduct => row !== null));
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [encoded]);

  if (!shared) {
    return (
      <section className={styles.page}>
        <h1 className={styles.title}>This shared list could not be read.</h1>
        <Link className={styles.button} href="/wishlist">Your wishlists</Link>
      </section>
    );
  }

  return (
    <section className={styles.page}>
      <p className={styles.kicker}>Shared list</p>
      <h1 className={styles.title}>{shared.name}</h1>
      <p className={styles.lede}>This link only lists product ids. Saving a copy keeps it in this browser.</p>
      <div className={styles.panel}>
        {products.map((product) => (
          <div key={product.id} className={styles.line}>
            <Link href={`/products/${product.id}`}>{product.name}</Link>
            <span>{money(product.price, product.currency)}</span>
          </div>
        ))}
        {products.length === 0 ? <p className={styles.muted}>Loading products…</p> : null}
        <button
          className={styles.button}
          type="button"
          disabled={saved}
          onClick={() => {
            saveWishlistBook(importShared(book, shared.name, shared.productIds, crypto.randomUUID()));
            setSaved(true);
          }}
        >
          {saved ? "Saved in this browser" : "Save a copy"}
        </button>
      </div>
    </section>
  );
}
