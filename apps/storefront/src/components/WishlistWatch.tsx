"use client";

import { useEffect, useSyncExternalStore } from "react";
import { discountPercent } from "@/lib/merchandising";
import { priceText } from "@/lib/money";
import { getServerWishlist, getWishlistSnapshot, noteObservations, subscribeWishlist, type WishlistObservation } from "@/lib/wishlist";

type CatalogProduct = {
  id: string;
  name: string;
  price: number | string;
  compareAtPrice?: number | string | null;
};

export function WishlistWatch() {
  const saved = useSyncExternalStore(subscribeWishlist, getWishlistSnapshot, getServerWishlist);
  const ids = saved.join(",");

  useEffect(() => {
    const productIds = ids ? ids.split(",") : [];
    if (productIds.length === 0) {
      return;
    }
    const controller = new AbortController();
    void (async () => {
      try {
        const products = await Promise.all(productIds.map(async (id) => {
          const response = await fetch(`/api/products/${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal });
          if (!response.ok) {
            return null;
          }
          return (await response.json()) as CatalogProduct;
        }));
        const amounts: Record<string, number> = {};
        let stockKnown = true;
        for (let index = 0; index < productIds.length && stockKnown; index += 50) {
          const chunk = productIds.slice(index, index + 50).join(",");
          const response = await fetch(`/api/inventory/availability?ids=${encodeURIComponent(chunk)}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) {
            stockKnown = false;
            break;
          }
          const body = (await response.json()) as { productId?: string; available?: number }[];
          for (const row of body) {
            if (row.productId && Number.isInteger(row.available)) {
              amounts[row.productId] = row.available as number;
            }
          }
        }
        if (controller.signal.aborted) {
          return;
        }
        const rows: WishlistObservation[] = [];
        for (const product of products) {
          if (!product) {
            continue;
          }
          rows.push({
            productId: product.id,
            name: product.name,
            price: priceText(product.price),
            onSale: discountPercent(product.price, product.compareAtPrice) != null,
            available: stockKnown ? amounts[product.id] ?? 0 : null,
          });
        }
        noteObservations(rows);
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    })();
    return () => controller.abort();
  }, [ids]);

  return null;
}
