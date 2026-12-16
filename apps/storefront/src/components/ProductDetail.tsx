"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSyncExternalStore } from "react";
import { useCart } from "@/components/CartProvider";
import { Rating } from "@/components/ProductCard";
import { RelatedProducts } from "@/components/Recommendations";
import { asAmount, discountPercent, stockLabel, stockLevel } from "@/lib/merchandising";
import { money, priceText } from "@/lib/money";
import { getServerWishlist, getWishlistSnapshot, subscribeWishlist, toggleWishlist } from "@/lib/wishlist";
import styles from "@/app/shop.module.css";

type Product = {
  id: string;
  name: string;
  description?: string | null;
  sku: string;
  price: number | string;
  compareAtPrice?: number | string | null;
  rating?: number | string | null;
  reviewCount?: number;
  currency: string;
  images?: { url: string; altText?: string | null }[];
  attributes?: Record<string, string>;
};

function AttributeList({ attributes }: { attributes?: Record<string, string> }) {
  const entries = Object.entries(attributes ?? {}).filter(([, value]) => value);
  if (entries.length === 0) {
    return null;
  }
  return (
    <dl className={styles.facts}>
      {entries.map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProductDetail({ id }: { id: string }) {
  const cart = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [notice, setNotice] = useState("");
  const [available, setAvailable] = useState<number | null>(null);
  const saved = useSyncExternalStore(subscribeWishlist, getWishlistSnapshot, getServerWishlist);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/products/${id}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 404) {
          setState("missing");
          return;
        }
        if (!response.ok) {
          setState("error");
          return;
        }
        setProduct((await response.json()) as Product);
        setState("ready");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState("error");
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/inventory/availability?ids=${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        const body = (await response.json()) as { productId?: string; available?: number }[];
        const row = body.find((item) => item.productId === id);
        setAvailable(row && Number.isInteger(row.available) ? row.available as number : 0);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (state !== "ready") {
      return;
    }
    void fetch(`/api/products/${id}/view`, { method: "POST" }).catch(() => undefined);
  }, [id, state]);

  if (state === "loading") {
    return <section className={styles.page}><p className={styles.muted}>Loading product…</p></section>;
  }
  if (state === "missing") {
    return <section className={styles.page}><p className={styles.empty}>This product is not available.</p></section>;
  }
  if (state === "error" || !product) {
    return <section className={styles.page}><p className={styles.error}>The product could not be loaded.</p></section>;
  }

  return (
    <section className={styles.page}>
      <p className={styles.kicker}>{product.sku}</p>
      <h1 className={styles.title}>{product.name}</h1>
      {(product.images ?? []).length > 0 ? (
        <div className={styles.actions}>
          {product.images?.map((image) => (
            <img key={image.url} className={styles.hero} src={image.url} alt={image.altText || product.name} />
          ))}
        </div>
      ) : null}
      <Rating rating={asAmount(product.rating)} reviews={product.reviewCount ?? 0} />
      {available != null ? <p className={`${styles.stock} ${styles[stockLevel(available)]}`}>{stockLabel(stockLevel(available))}</p> : null}
      <p className={styles.price}>
        {discountPercent(product.price, product.compareAtPrice) != null && asAmount(product.compareAtPrice) != null ? (
          <s className={styles.was}>{money(asAmount(product.compareAtPrice) as number, product.currency)}</s>
        ) : null}
        <span>{money(product.price, product.currency)}</span>
        {discountPercent(product.price, product.compareAtPrice) != null ? (
          <span className={styles.off}>-{discountPercent(product.price, product.compareAtPrice)}%</span>
        ) : null}
      </p>
      <p className={styles.lede}>{product.description || "No description is stored for this product."}</p>
      <AttributeList attributes={product.attributes} />
      <div className={styles.actions}>
        <label>
          Quantity
          <input
            className={styles.quantity}
            type="number"
            min={1}
            max={100}
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
          />
        </label>
        <button
          className={saved.includes(product.id) ? styles.button : styles.buttonQuiet}
          type="button"
          aria-pressed={saved.includes(product.id)}
          onClick={() => toggleWishlist(product.id)}
        >
          {saved.includes(product.id) ? "Saved" : "Save"}
        </button>
        <button
          className={styles.button}
          type="button"
          disabled={available === 0}
          onClick={() => {
            cart.add({
              productId: product.id,
              name: product.name,
              unitPrice: priceText(product.price),
              currency: product.currency,
              quantity: Number.isInteger(quantity) ? quantity : 1,
            });
            setNotice("Added to the cart on this browser.");
          }}
        >
          Add to cart
        </button>
        <Link className={styles.buttonQuiet} href="/cart">Go to cart</Link>
      </div>
      {notice ? <p className={styles.good}>{notice}</p> : null}
      <RelatedProducts productId={id} />
    </section>
  );
}
