"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { browserEstimate, checkoutLines, quantityWithinStock } from "@/lib/cart";
import { asAmount, discountPercent, stockLabel, stockLevel } from "@/lib/merchandising";
import { providerFeeCents, readExtras, readProvider, writeExtras, writeProvider, type OfferCatalog, type ShippingProvider } from "@/lib/offers";
import { money, priceText } from "@/lib/money";
import { variantFacts } from "@/lib/product-page";
import { rememberWishlist } from "@/lib/wishlist";
import styles from "@/app/shop.module.css";

type CatalogProduct = {
  id: string;
  name: string;
  brand?: string | null;
  sku?: string;
  price: number | string;
  compareAtPrice?: number | string | null;
  currency: string;
  images?: { url: string; altText?: string | null }[];
  attributes?: Record<string, string>;
};

export function CartView() {
  const cart = useCart();
  const [products, setProducts] = useState<Record<string, CatalogProduct>>({});
  const [stock, setStock] = useState<Record<string, number> | null>(null);
  const ids = [...cart.lines, ...cart.saved].map((line) => line.productId).join(",");

  useEffect(() => {
    const productIds = ids ? ids.split(",") : [];
    if (productIds.length === 0) {
      setProducts({});
      setStock({});
      return;
    }
    const controller = new AbortController();
    void Promise.all(productIds.map(async (id) => {
      const response = await fetch(`/api/products/${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal });
      if (!response.ok) {
        return null;
      }
      return (await response.json()) as CatalogProduct;
    }))
      .then((rows) => {
        if (controller.signal.aborted) {
          return;
        }
        const next: Record<string, CatalogProduct> = {};
        for (const row of rows) {
          if (row) {
            next[row.id] = row;
          }
        }
        setProducts(next);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      });
    void (async () => {
      const amounts: Record<string, number> = {};
      try {
        for (let index = 0; index < productIds.length; index += 50) {
          const chunk = productIds.slice(index, index + 50).join(",");
          const response = await fetch(`/api/inventory/availability?ids=${encodeURIComponent(chunk)}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) {
            return;
          }
          const body = (await response.json()) as { productId?: string; available?: number }[];
          for (const row of body) {
            if (row.productId && Number.isInteger(row.available)) {
              amounts[row.productId] = row.available as number;
            }
          }
        }
        if (!controller.signal.aborted) {
          for (const id of productIds) {
            if (amounts[id] == null) {
              amounts[id] = 0;
            }
          }
          setStock(amounts);
        }
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    })();
    return () => controller.abort();
  }, [ids]);

  useEffect(() => {
    if (!stock) {
      return;
    }
    for (const line of cart.lines) {
      const available = stock[line.productId];
      if (!Number.isInteger(available)) {
        continue;
      }
      if (available < 1) {
        if (cart.selected.includes(line.productId)) {
          cart.select(line.productId, false);
        }
        continue;
      }
      const next = quantityWithinStock(line.quantity, available);
      if (next !== line.quantity) {
        cart.setQuantity(line.productId, next);
      }
    }
  }, [cart, stock]);

  const chosen = checkoutLines(cart).filter((line) => (stock?.[line.productId] ?? 1) > 0);
  const estimate = browserEstimate(chosen.map((line) => {
    const product = products[line.productId];
    return product
      ? { ...line, unitPrice: priceText(product.price), currency: product.currency }
      : line;
  }));
  const allSelected = cart.lines.length > 0 && cart.lines.every((line) => cart.selected.includes(line.productId));
  const blocked = chosen.length === 0 || chosen.some((line) => {
    const available = stock?.[line.productId];
    return available != null && line.quantity > available;
  });

  return (
    <section className={styles.page}>
      <h1 className={styles.title}>Cart</h1>
      <p className={styles.lede}>
        This cart stays in the browser. The server will price the order itself.
        A signed-in cart is also saved as product ids and quantities, without prices, so another device can load the same items.
      </p>
      {cart.lines.length === 0 && cart.saved.length === 0 ? (
        <Link className={styles.button} href="/">Continue shopping</Link>
      ) : (
        <div className={styles.cartLayout}>
          <div className={styles.panel}>
            {cart.lines.length > 0 ? (
              <label className={styles.cartCheck}>
                <input type="checkbox" checked={allSelected} onChange={() => cart.selectAll(!allSelected)} />
                Select all
              </label>
            ) : (
              <p className={styles.muted}>No items are in the cart.</p>
            )}
            {cart.lines.map((line) => {
              const product = products[line.productId];
              const available = stock ? (stock[line.productId] ?? 0) : null;
              const level = available == null ? null : stockLevel(available);
              const unit = product ? priceText(product.price) : line.unitPrice;
              const currency = product?.currency ?? line.currency;
              const original = product ? asAmount(product.compareAtPrice) : null;
              const percent = product ? discountPercent(product.price, product.compareAtPrice) : null;
              const image = product?.images?.[0];
              const options = variantFacts(product?.attributes);
              const subtotalCents = Math.round(Number(unit) * 100) * line.quantity;
              return (
                <article key={line.productId} className={styles.cartLine}>
                  <input
                    type="checkbox"
                    checked={cart.selected.includes(line.productId)}
                    disabled={available === 0}
                    aria-label={`Select ${line.name}`}
                    onChange={(event) => cart.select(line.productId, event.target.checked)}
                  />
                  <Link href={`/products/${line.productId}`}>
                    {image?.url ? (
                      <img className={styles.cartThumb} src={image.url} alt={image.altText || line.name} />
                    ) : (
                      <span className={styles.cartThumb}>{line.name.slice(0, 1)}</span>
                    )}
                  </Link>
                  <div className={styles.cartBody}>
                    {product?.brand ? <p className={styles.kicker}>{product.brand}</p> : null}
                    <Link href={`/products/${line.productId}`}><strong>{product?.name ?? line.name}</strong></Link>
                    {product?.sku ? <p className={styles.sku}>SKU {product.sku}</p> : null}
                    {options.length > 0 ? (
                      <p className={styles.muted}>{options.map((option) => `${option.label}: ${option.value}`).join(" · ")}</p>
                    ) : null}
                    <p className={styles.price}>
                      {percent != null && original != null ? <s className={styles.was}>{money(original, currency)}</s> : null}
                      <span>{money(unit, currency)} each</span>
                      {percent != null ? <span className={styles.off}>-{percent}%</span> : null}
                    </p>
                    {level ? <p className={`${styles.stock} ${styles[level]}`}>{stockLabel(level)}{available != null && available > 0 ? ` · ${available} available` : ""}</p> : <p className={styles.muted}>Checking availability…</p>}
                    <div className={styles.cartActions}>
                      <div className={styles.stepper}>
                        <button type="button" aria-label={`Decrease quantity for ${line.name}`} disabled={line.quantity <= 1} onClick={() => cart.setQuantity(line.productId, line.quantity - 1)}>−</button>
                        <input aria-label={`Quantity for ${line.name}`} type="number" min={1} max={available != null && available > 0 ? Math.min(available, 100) : 100} value={line.quantity} onChange={(event) => cart.setQuantity(line.productId, quantityWithinStock(Number(event.target.value), available))} />
                        <button type="button" aria-label={`Increase quantity for ${line.name}`} disabled={available === 0 || line.quantity >= (available == null ? 100 : Math.min(available, 100))} onClick={() => cart.setQuantity(line.productId, quantityWithinStock(line.quantity + 1, available))}>+</button>
                      </div>
                      <strong>{money((subtotalCents / 100).toFixed(2), currency)}</strong>
                    </div>
                    <div className={styles.actions}>
                      <button className={styles.buttonQuiet} type="button" onClick={() => cart.save(line.productId)}>Save for later</button>
                      <button className={styles.buttonQuiet} type="button" onClick={() => { rememberWishlist(line.productId); cart.remove(line.productId); }}>Move to wishlist</button>
                      <button className={styles.buttonQuiet} type="button" onClick={() => cart.remove(line.productId)}>Remove</button>
                    </div>
                  </div>
                </article>
              );
            })}
            {cart.saved.length > 0 ? (
              <div className={styles.detailBlock}>
                <h2 className={styles.sectionTitle}>Saved for later</h2>
                {cart.saved.map((line) => {
                  const product = products[line.productId];
                  const image = product?.images?.[0];
                  return (
                    <article key={line.productId} className={styles.cartLine}>
                      <Link href={`/products/${line.productId}`}>
                        {image?.url ? <img className={styles.cartThumb} src={image.url} alt="" /> : <span className={styles.cartThumb}>{line.name.slice(0, 1)}</span>}
                      </Link>
                      <div>
                        <strong>{product?.name ?? line.name}</strong>
                        <div className={styles.actions}>
                          <button className={styles.buttonQuiet} type="button" onClick={() => cart.restore(line.productId)}>Move to cart</button>
                          <button className={styles.buttonQuiet} type="button" onClick={() => { rememberWishlist(line.productId); cart.discardSaved(line.productId); }}>Move to wishlist</button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}
          </div>
          <aside className={`${styles.panel} ${styles.cartSummary}`}>
            <h2 className={styles.sectionTitle}>Order summary</h2>
            <p className={styles.muted}>{chosen.length} {chosen.length === 1 ? "item" : "items"} selected</p>
            {estimate ? <CartEstimate merchandise={estimate.merchandise} currency={estimate.currency} /> : <p className={styles.muted}>Select an item to see an estimate.</p>}
            <OfferFields />
            <label>
              Coupon code
              <input className={styles.input} value={cart.coupon} maxLength={40} autoComplete="off" aria-label="Coupon code" onChange={(event) => cart.setCoupon(event.target.value)} />
            </label>
            <p className={styles.muted}>The code is sent at checkout. The order service accepts or rejects it and calculates the discount.</p>
            {blocked ? <p className={styles.muted}>Choose an in-stock item before checkout.</p> : null}
            {blocked ? (
              <button className={styles.button} type="button" disabled>Continue to checkout</button>
            ) : (
              <Link className={styles.button} href="/checkout">Continue to checkout</Link>
            )}
            <Link className={styles.buttonQuiet} href="/">Continue shopping</Link>
            <button className={styles.buttonQuiet} type="button" disabled={cart.lines.length === 0 && cart.coupon === ""} onClick={() => cart.clear()}>Clear cart</button>
          </aside>
        </div>
      )}
    </section>
  );
}

function CartEstimate({ merchandise, currency }: { merchandise: string; currency: string }) {
  const [providers, setProviders] = useState<ShippingProvider[]>([]);
  const [provider, setProvider] = useState("shop-desk");
  useEffect(() => {
    setProvider(readProvider());
    const controller = new AbortController();
    void fetch("/api/offers", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        const body = (await response.json()) as OfferCatalog;
        setProviders(body.providers ?? []);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const chosen = providers.find((item) => item.code === provider) ?? providers[0];
  const shipping = providerFeeCents(chosen, Math.round(Number(merchandise) * 100));
  const shown = ((Math.round(Number(merchandise) * 100) + shipping) / 100).toFixed(2);
  return (
    <>
      <label>
        Shipping
        <select
          className={styles.select}
          aria-label="Shipping provider"
          value={chosen?.code ?? provider}
          onChange={(event) => {
            setProvider(event.target.value);
            writeProvider(event.target.value);
          }}
        >
          {(providers.length > 0 ? providers : [{ code: "shop-desk", name: "Shop desk", fee: 5, minDays: 2, maxDays: 4, currency }]).map((item) => (
            <option key={item.code} value={item.code}>{item.name}</option>
          ))}
        </select>
      </label>
      <dl className={styles.summary}>
        <div><dt>Merchandise</dt><dd>{money(merchandise, currency)}</dd></div>
        <div><dt>Shipping estimate</dt><dd>{money((shipping / 100).toFixed(2), currency)}</dd></div>
        <div><dt>Tax</dt><dd>{money("0.00", currency)}</dd></div>
        <div><dt>Browser estimate</dt><dd>{money(shown, currency)}</dd></div>
      </dl>
      <p className={styles.muted}>
        {chosen ? `${chosen.name}: ${chosen.minDays}–${chosen.maxDays} days. ` : ""}
        The fee is the published rate. It drops to 0 at that provider's free-shipping threshold. The server prices the order again. This is not a carrier quote. Tax is 0.
      </p>
    </>
  );
}

function OfferFields() {
  const [extras, setExtras] = useState(readExtras);
  function save(next: typeof extras) {
    setExtras(next);
    writeExtras(next);
  }
  return (
    <>
      <label>
        Gift card
        <input className={styles.input} value={extras.giftCard} maxLength={40} autoComplete="off" aria-label="Gift card" onChange={(event) => save({ ...extras, giftCard: event.target.value })} />
      </label>
      <label>
        Referral code
        <input className={styles.input} value={extras.referral} maxLength={40} autoComplete="off" aria-label="Referral code" onChange={(event) => save({ ...extras, referral: event.target.value })} />
      </label>
      <label>
        <input type="checkbox" checked={extras.usePoints} onChange={(event) => save({ ...extras, usePoints: event.target.checked })} /> Use my points
      </label>
      <p className={styles.muted}>The server decides how much a gift card or points are worth. One point is one cent, and one cent stays on the simulated card.</p>
    </>
  );
}
