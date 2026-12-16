"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useCart } from "@/components/CartProvider";
import { Rating } from "@/components/ProductCard";
import { ProductExtras } from "@/components/Recommendations";
import { asAmount, discountPercent, stockLabel, stockLevel } from "@/lib/merchandising";
import { money, priceText } from "@/lib/money";
import { rememberView } from "@/lib/account";
import { clampQuantity, deliveryWindow, formatDay, HANDLING_BUSINESS_DAYS, specificationRows, variantFacts } from "@/lib/product-page";
import { getServerWishlist, getWishlistSnapshot, subscribeWishlist, toggleWishlist } from "@/lib/wishlist";
import styles from "@/app/shop.module.css";

type Product = {
  id: string;
  sellerId?: string;
  categoryId?: string;
  name: string;
  description?: string | null;
  brand?: string | null;
  sku: string;
  price: number | string;
  compareAtPrice?: number | string | null;
  rating?: number | string | null;
  reviewCount?: number;
  currency: string;
  images?: { url: string; altText?: string | null; position?: number }[];
  attributes?: Record<string, string>;
};

export function ProductDetail({ id }: { id: string }) {
  const cart = useCart();
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [notice, setNotice] = useState("");
  const [available, setAvailable] = useState<number | null>(null);
  const saved = useSyncExternalStore(subscribeWishlist, getWishlistSnapshot, getServerWishlist);

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    setProduct(null);
    setQuantity(1);
    setImageIndex(0);
    setNotice("");
    setAvailable(null);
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
    if (state !== "ready" || !product) {
      return;
    }
    const image = [...(product.images ?? [])].sort((left, right) => (left.position ?? 0) - (right.position ?? 0))[0]?.url;
    rememberView({
      id: product.id,
      name: product.name,
      price: String(product.price),
      currency: product.currency,
      ...(image ? { image } : {}),
    });
    void fetch(`/api/products/${id}/view`, { method: "POST" }).catch(() => undefined);
  }, [id, product, state]);

  useEffect(() => {
    setQuantity((current) => clampQuantity(current, available));
  }, [available]);

  if (state === "loading") {
    return <section className={styles.page}><p className={styles.muted}>Loading product…</p></section>;
  }
  if (state === "missing") {
    return <section className={styles.page}><p className={styles.empty}>This product is not available.</p></section>;
  }
  if (state === "error" || !product) {
    return <section className={styles.page}><p className={styles.error}>The product could not be loaded.</p></section>;
  }

  const images = [...(product.images ?? [])].sort((left, right) => (left.position ?? 0) - (right.position ?? 0));
  const image = images[imageIndex] ?? images[0];
  const wished = saved.includes(product.id);
  const percent = discountPercent(product.price, product.compareAtPrice);
  const original = asAmount(product.compareAtPrice);
  const rating = asAmount(product.rating);
  const reviews = product.reviewCount ?? 0;
  const level = available == null ? null : stockLevel(available);
  const cap = available == null ? 100 : Math.min(100, available);
  const options = variantFacts(product.attributes);
  const specs = specificationRows(product.attributes);
  const arrival = deliveryWindow(new Date());
  const arrivalText = `${formatDay(arrival.from)} – ${formatDay(arrival.to)}`;

  function addToCart() {
    if (available === 0) {
      return;
    }
    cart.add({
      productId: product!.id,
      name: product!.name,
      unitPrice: priceText(product!.price),
      currency: product!.currency,
      quantity: clampQuantity(quantity, available),
    });
    setNotice("Added to the cart on this browser.");
  }

  return (
    <section className={styles.page}>
      <div className={styles.detailTop}>
        <div className={styles.gallery} role="region" aria-label="Product images">
          {image?.url ? (
            <img className={styles.galleryMain} src={image.url} alt={image.altText || product.name} />
          ) : (
            <div className={styles.galleryFallback} aria-hidden="true">{product.name.slice(0, 1)}</div>
          )}
          {images.length > 1 ? (
            <div className={styles.thumbs}>
              {images.map((item, index) => (
                <button
                  key={item.url}
                  type="button"
                  aria-pressed={index === imageIndex}
                  aria-label={item.altText || `Image ${index + 1} of ${product.name}`}
                  onClick={() => setImageIndex(index)}
                >
                  <img src={item.url} alt="" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className={styles.buyBox}>
          {product.brand ? <p className={styles.kicker}>{product.brand}</p> : null}
          <h1 className={styles.sectionTitle}>{product.name}</h1>
          <p className={styles.sku}>SKU {product.sku}</p>
          <a className={styles.reviewLink} href="#reviews">
            <Rating rating={rating} reviews={reviews} />
          </a>
          <p className={styles.price}>
            {percent != null && original != null ? <s className={styles.was}>{money(original, product.currency)}</s> : null}
            <span>{money(product.price, product.currency)}</span>
            {percent != null ? <span className={styles.off}>-{percent}%</span> : null}
          </p>
          <p className={styles.lede}>{product.description || "No description is stored for this product."}</p>
          {options.length > 0 ? (
            <div className={styles.options}>
              {options.map((option) => (
                <div key={option.key}>
                  <p className={styles.kicker}>{option.label}</p>
                  <p className={styles.option}>{option.value}</p>
                </div>
              ))}
            </div>
          ) : null}
          {level ? (
            <p className={`${styles.stock} ${styles[level]}`}>
              {stockLabel(level)}
              {available != null && available > 0 ? ` · ${available} available` : ""}
            </p>
          ) : (
            <p className={styles.muted}>Checking availability…</p>
          )}
          <div className={styles.stepper} role="group" aria-label="Quantity">
            <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1 || available === 0} onClick={() => setQuantity((current) => clampQuantity(current - 1, available))}>−</button>
            <input
              aria-label="Quantity"
              type="number"
              min={1}
              max={Math.max(cap, 1)}
              value={quantity}
              disabled={available === 0}
              onChange={(event) => setQuantity(clampQuantity(Number(event.target.value), available))}
            />
            <button type="button" aria-label="Increase quantity" disabled={available === 0 || quantity >= cap} onClick={() => setQuantity((current) => clampQuantity(current + 1, available))}>+</button>
          </div>
          <div className={styles.actions}>
            <button className={styles.button} type="button" disabled={available === 0} onClick={addToCart}>
              {available === 0 ? "Out of stock" : "Add to cart"}
            </button>
            <button
              className={styles.buttonQuiet}
              type="button"
              disabled={available === 0}
              onClick={() => {
                addToCart();
                router.push("/checkout");
              }}
            >
              Buy now
            </button>
            <button
              className={styles.heart}
              type="button"
              aria-pressed={wished}
              aria-label={wished ? `Remove ${product.name} from saved products` : `Save ${product.name}`}
              onClick={() => toggleWishlist(product.id)}
            >
              <HeartIcon filled={wished} />
            </button>
          </div>
          {product.sellerId ? (
            <p className={styles.muted}>
              <Link href={`/messages?seller=${product.sellerId}&product=${product.id}&productName=${encodeURIComponent(product.name)}`}>Message the seller</Link>
              {" "}about this product. The shop stores the conversation. It does not send email.
            </p>
          ) : null}
          {notice ? <p className={styles.good}>{notice}</p> : null}
          <p className={styles.muted}>Estimated delivery {arrivalText}. Ships in {HANDLING_BUSINESS_DAYS} business days.</p>
        </div>
      </div>

      <div className={styles.policies}>
        <section className={styles.panel} id="shipping">
          <h2 className={styles.sectionTitle}>Shipping</h2>
          <p className={styles.lede}>
            Packed within 2 business days. Arrival is estimated at 5 to 7 business days after dispatch.
            Checkout checks the price and the stock again. Choose Shop desk, Local courier, or Store pickup there. The fee and the delivery window are published by the shop. This shop does not book a carrier.
          </p>
        </section>
        <section className={styles.panel} id="returns">
          <h2 className={styles.sectionTitle}>Returns and refunds</h2>
          <p className={styles.lede}>
            An unused item can be returned within 30 days of delivery. A refund follows the original payment.
            Payment on this shop is simulated, so no money is moved.
          </p>
        </section>
      </div>

      <section className={styles.detailBlock} id="specifications">
        <h2 className={styles.sectionTitle}>Specifications</h2>
        {specs.length > 0 ? (
          <dl className={styles.facts}>
            {specs.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className={styles.muted}>No specifications are stored for this product.</p>
        )}
      </section>

      <section className={styles.detailBlock} id="reviews">
        <h2 className={styles.sectionTitle}>Customer reviews</h2>
        <Rating rating={rating} reviews={reviews} />
        <p className={styles.muted}>The catalog stores this average and review count. Individual reviews are not stored.</p>
      </section>

      <ProductExtras productId={id} categoryId={product.categoryId} />
    </section>
  );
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
