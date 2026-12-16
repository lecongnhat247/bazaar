import Link from "next/link";
import styles from "./shell.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div>
          <p className={styles.footerBrand}>BAZAAR</p>
          <p>A local multi-vendor shop. Prices and stock are checked again at checkout. Payment on this shop is simulated.</p>
        </div>
        <div>
          <h2>Shop</h2>
          <Link href="/">Products</Link>
          <Link href="/flash">Sale</Link>
          <Link href="/offers">Offers</Link>
          <Link href="/wishlist">Saved</Link>
          <Link href="/cart">Cart</Link>
          <Link href="/orders">Orders</Link>
          <Link href="/messages">Messages</Link>
          <Link href="/guide">Guide</Link>
        </div>
        <div>
          <h2>Account</h2>
          <Link href="/account">Account</Link>
          <Link href="/login">Sign in</Link>
          <a href="/api/auth/logout">Sign out</a>
        </div>
      </div>
    </footer>
  );
}
