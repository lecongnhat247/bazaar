"use client";

import { SORTS, type MinRating, type SortId, useShop } from "@/components/ShopProvider";
import type { FilterSummary } from "@/components/useShopListing";
import { stockLabel, type StockLevel } from "@/lib/merchandising";
import styles from "@/app/shop.module.css";

const RATINGS: { id: MinRating; label: string }[] = [
  { id: "", label: "Any" },
  { id: "4", label: "4 and up" },
  { id: "3", label: "3 and up" },
];

const LEVELS: StockLevel[] = ["in", "low", "out"];

export function FilterSidebar({ summary }: { summary: FilterSummary | null }) {
  const shop = useShop();
  const active = shop.query.trim() !== ""
    || shop.categoryId !== ""
    || shop.minPrice !== ""
    || shop.maxPrice !== ""
    || shop.brands.length > 0
    || shop.minRating !== ""
    || shop.availability.length > 0
    || shop.discounted
    || shop.sortId !== "newest";

  return (
    <aside className={styles.sidebar} aria-label="Filters">
      <div>
        <p className={styles.kicker}>Category</p>
        <div className={styles.sideList}>
          <button type="button" aria-pressed={shop.categoryId === ""} onClick={() => shop.setCategoryId("")}>
            All
          </button>
          {shop.categories.map((category) => (
            <button
              key={category.id}
              type="button"
              aria-pressed={shop.categoryId === category.id}
              onClick={() => shop.setCategoryId(category.id)}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className={styles.kicker}>Brand</p>
        {summary && summary.brands.length > 0 ? (
          <div className={styles.sideList}>
            {summary.brands.map((brand) => (
              <button
                key={brand.name}
                type="button"
                aria-pressed={shop.brands.some((item) => item.toLowerCase() === brand.name.toLowerCase())}
                onClick={() => shop.toggleBrand(brand.name)}
              >
                <span>{brand.name}</span>
                <span className={styles.count}>{brand.count}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className={styles.muted}>No brands in this list.</p>
        )}
      </div>
      <div>
        <p className={styles.kicker}>Rating</p>
        <div className={styles.sideList}>
          {RATINGS.map((rating) => (
            <button
              key={rating.id || "any"}
              type="button"
              aria-pressed={shop.minRating === rating.id}
              onClick={() => shop.setMinRating(rating.id)}
            >
              <span>{rating.label}</span>
              {summary && rating.id === "4" ? <span className={styles.count}>{summary.rating4}</span> : null}
              {summary && rating.id === "3" ? <span className={styles.count}>{summary.rating3}</span> : null}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className={styles.kicker}>Availability</p>
        <div className={styles.sideList}>
          {LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              aria-pressed={shop.availability.includes(level)}
              onClick={() => shop.toggleAvailability(level)}
            >
              <span>{stockLabel(level)}</span>
              {summary?.availability ? <span className={styles.count}>{summary.availability[level]}</span> : null}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className={styles.kicker}>Discount</p>
        <div className={styles.sideList}>
          <button type="button" aria-pressed={shop.discounted} onClick={() => shop.setDiscounted(!shop.discounted)}>
            <span>On sale</span>
            {summary ? <span className={styles.count}>{summary.discounted}</span> : null}
          </button>
        </div>
      </div>
      <div className={styles.sideFields}>
        <p className={styles.kicker}>Price</p>
        <input
          className={`${styles.input} ${styles.sideField}`}
          value={shop.minPrice}
          inputMode="decimal"
          placeholder="Min price"
          aria-label="Minimum price"
          onChange={(event) => shop.setMinPrice(event.target.value.trim())}
        />
        <input
          className={`${styles.input} ${styles.sideField}`}
          value={shop.maxPrice}
          inputMode="decimal"
          placeholder="Max price"
          aria-label="Maximum price"
          onChange={(event) => shop.setMaxPrice(event.target.value.trim())}
        />
      </div>
      <div className={styles.sideFields}>
        <p className={styles.kicker}>Sort</p>
        <select
          className={`${styles.select} ${styles.sideField}`}
          aria-label="Sort products"
          value={shop.sortId}
          onChange={(event) => shop.setSortId(event.target.value as SortId)}
        >
          {SORTS.map((item) => (
            <option key={item.id} value={item.id}>{item.label}</option>
          ))}
        </select>
      </div>
      <button className={styles.buttonQuiet} type="button" disabled={!active} onClick={() => shop.reset()}>
        Clear all filters
      </button>
    </aside>
  );
}
