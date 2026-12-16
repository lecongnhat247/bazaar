"use client";

import { SORTS, type SortId, useShop } from "@/components/ShopProvider";
import styles from "@/app/shop.module.css";

export function FilterSidebar() {
  const shop = useShop();
  const filtered = shop.query.trim() !== "" || shop.categoryId !== "" || shop.minPrice !== "" || shop.maxPrice !== "" || shop.sortId !== "newest";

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
      {filtered ? (
        <button className={styles.buttonQuiet} type="button" onClick={() => shop.reset()}>
          Clear filters
        </button>
      ) : null}
    </aside>
  );
}
