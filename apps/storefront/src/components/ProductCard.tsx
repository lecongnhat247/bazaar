"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Highlight } from "@/components/Highlight";
import { useCart } from "@/components/CartProvider";
import { asAmount, discountPercent, stockLabel, stockLevel } from "@/lib/merchandising";
import { money, priceText } from "@/lib/money";
import { getServerWishlist, getWishlistSnapshot, subscribeWishlist, toggleWishlist } from "@/lib/wishlist";
import styles from "@/app/shop.module.css";

export type ShopProduct = {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  compareAtPrice?: number | string | null;
  rating?: number | string | null;
  reviewCount?: number;
  currency: string;
  brand?: string | null;
  sku: string;
  images?: { url: string; altText?: string | null }[];
  attributes?: Record<string, string>;
};

export function ProductCard({
  product,
  category,
  available,
  onAdded,
  added,
  query = "",
}: {
  product: ShopProduct;
  category?: string;
  available: number | null;
  added: boolean;
  query?: string;
  onAdded: (product: ShopProduct) => void;
}) {
  const cart = useCart();
  const saved = useSyncExternalStore(subscribeWishlist, getWishlistSnapshot, getServerWishlist);
  const wished = saved.includes(product.id);
  const percent = discountPercent(product.price, product.compareAtPrice);
  const original = asAmount(product.compareAtPrice);
  const rating = asAmount(product.rating);
  const reviews = product.reviewCount ?? 0;
  const level = available == null ? null : stockLevel(available);

  return (
    <article className={styles.card}>
      <div className={styles.photoWrap}>
        <Link href={`/products/${product.id}`} aria-label={product.name}>
          <ProductPhoto product={product} />
        </Link>
        {percent != null ? <span className={styles.sale}>-{percent}%</span> : null}
        <span className={styles.heartSlot}>
        <button
            className={styles.heart}
            type="button"
            aria-pressed={wished}
            aria-label={wished ? `Remove ${product.name} from saved products` : `Save ${product.name}`}
            onClick={() => toggleWishlist(product.id)}
          >
            <HeartIcon filled={wished} />
          </button>
        </span>
      </div>
      <Link className={styles.cardBody} href={`/products/${product.id}`}>
        {category || product.brand ? (
          <p className={styles.kicker}>
            {category ? <Highlight text={category} query={query} /> : null}
            {category && product.brand ? " · " : null}
            {product.brand ? <Highlight text={product.brand} query={query} /> : null}
          </p>
        ) : null}
        <h2><Highlight text={product.name} query={query} /></h2>
        <Rating rating={rating} reviews={reviews} />
        {level ? <p className={`${styles.stock} ${styles[level]}`}>{stockLabel(level)}</p> : null}
        <p className={styles.price}>
          {percent != null && original != null ? <s className={styles.was}>{money(original, product.currency)}</s> : null}
          <span>{money(product.price, product.currency)}</span>
        </p>
      </Link>
      <div className={styles.quick}>
      <button
          className={styles.button}
          type="button"
          disabled={level === "out"}
          onClick={() => {
            cart.add({
              productId: product.id,
              name: product.name,
              unitPrice: priceText(product.price),
              currency: product.currency,
              quantity: 1,
            });
            onAdded(product);
          }}
        >
          {level === "out" ? "Out of stock" : added ? "Added" : "Quick Add to Cart"}
        </button>
      </div>
    </article>
  );
}

export function Rating({ rating, reviews }: { rating: number | null; reviews: number }) {
  if (rating == null || reviews < 1) {
    return <p className={styles.rating}>No reviews yet</p>;
  }
  const width = Math.max(0, Math.min(100, (rating / 5) * 100));
  return (
    <p className={styles.rating}>
      <span className={styles.stars} aria-hidden="true">
        <span className={styles.starTrack}>★★★★★</span>
        <span className={styles.starFill} style={{ width: `${width}%` }}>★★★★★</span>
      </span>
      <span>{rating.toFixed(1)} · {reviews} {reviews === 1 ? "review" : "reviews"}</span>
    </p>
  );
}

function ProductPhoto({ product }: { product: ShopProduct }) {
  const image = product.images?.[0];
  if (!image?.url) {
    return <div className={styles.mark} aria-hidden="true">{product.name.slice(0, 1)}</div>;
  }
  return <img className={styles.photo} src={image.url} alt={image.altText || product.name} />;
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg className={styles.heartIcon} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}
