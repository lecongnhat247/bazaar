"use client";

import { FilterSidebar } from "@/components/FilterSidebar";
import { ProductBrowser } from "@/components/ProductBrowser";
import { useShopListing } from "@/components/useShopListing";
import styles from "@/app/shop.module.css";

export function ShopBrowse() {
  const listing = useShopListing();
  return (
    <div className={styles.shop}>
      <FilterSidebar summary={listing.summary} />
      <ProductBrowser listing={listing} />
    </div>
  );
}
