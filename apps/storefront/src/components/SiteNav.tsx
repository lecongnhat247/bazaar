"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useShop } from "@/components/ShopProvider";
import styles from "./shell.module.css";

export function SiteNav() {
  const shop = useShop();
  const pathname = usePathname();

  return (
    <nav className={styles.nav} aria-label="Departments">
      <div className={styles.navInner}>
        <button type="button" aria-pressed={pathname === "/" && shop.categoryId === ""} onClick={() => shop.setCategoryId("")}>
          All
        </button>
        {shop.categories.map((category) => (
          <button
            key={category.id}
            type="button"
            aria-pressed={pathname === "/" && shop.categoryId === category.id}
            onClick={() => shop.setCategoryId(category.id)}
          >
            {category.name}
          </button>
        ))}
        <Link href="/flash" aria-current={pathname.startsWith("/flash") ? "page" : undefined}>
          Sale
        </Link>
        <Link href="/offers" aria-current={pathname.startsWith("/offers") ? "page" : undefined}>
          Offers
        </Link>
        <Link href="/orders" aria-current={pathname.startsWith("/orders") ? "page" : undefined}>
          Orders
        </Link>
      </div>
    </nav>
  );
}
