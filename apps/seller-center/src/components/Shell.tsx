"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { isSeller } from "@/lib/roles";
import type { StoreProfile } from "@/lib/types";
import styles from "../app/seller.module.css";

type Session = {
  authenticated: boolean;
  name?: string;
  roles: string[];
};

type Item = { href: string; label: string; icon: string };

const SECTIONS: { title: string; links: Item[] }[] = [
  {
    title: "Overview",
    links: [
      { href: "/", label: "Dashboard", icon: "dashboard" },
      { href: "/performance", label: "Performance", icon: "performance" },
    ],
  },
  {
    title: "Catalog",
    links: [
      { href: "/products", label: "Products", icon: "box" },
      { href: "/products/variants", label: "Variants", icon: "layers" },
      { href: "/inventory", label: "Inventory", icon: "archive" },
    ],
  },
  {
    title: "Sales & orders",
    links: [
      { href: "/orders", label: "Orders", icon: "bag" },
      { href: "/shipping", label: "Shipping", icon: "truck" },
      { href: "/promotions", label: "Promotions", icon: "tag" },
    ],
  },
  {
    title: "Finance",
    links: [
      { href: "/analytics", label: "Sales analytics", icon: "chart" },
      { href: "/revenue", label: "Revenue", icon: "coins" },
      { href: "/commission", label: "Commission", icon: "percent" },
      { href: "/payouts", label: "Payouts", icon: "bank" },
    ],
  },
  {
    title: "Customer experience",
    links: [
      { href: "/reviews", label: "Reviews", icon: "star" },
      { href: "/messages", label: "Messages", icon: "chat" },
    ],
  },
  {
    title: "Store settings",
    links: [
      { href: "/store", label: "Store profile", icon: "house" },
      { href: "/branding", label: "Branding", icon: "image" },
    ],
  },
];

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Active",
  PENDING_APPROVAL: "Pending approval",
  SUSPENDED: "Suspended",
  REJECTED: "Rejected",
};

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [store, setStore] = useState<StoreProfile | null | undefined>(undefined);
  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const login = pathname.startsWith("/login");
  const mail = pathname.startsWith("/messages");
  const seller = Boolean(session?.authenticated && isSeller(session.roles));

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.querySelector("nav a[aria-current='page']")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [pathname, session, menuOpen]);

  useEffect(() => {
    if (login) {
      return;
    }
    let cancelled = false;
    fetch("/api/session")
      .then((response) => response.json())
      .then((body: Session) => {
        if (!cancelled) {
          setSession(body);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSession({ authenticated: false, roles: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [login]);

  useEffect(() => {
    if (login || !seller) {
      return;
    }
    let cancelled = false;
    api<StoreProfile>("/api/backend/sellers/me")
      .then((body) => {
        if (!cancelled) {
          setStore(body);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled && caught instanceof ApiError && caught.status === 404) {
          setStore(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [login, seller]);

  useEffect(() => {
    if (login || !seller) {
      return;
    }
    let cancelled = false;
    fetch("/api/messages/conversations", { cache: "no-store" })
      .then((response) => response.ok ? response.json() as Promise<{ unread?: number }> : null)
      .then((body) => {
        if (!cancelled && body && typeof body.unread === "number") {
          setUnread(body.unread);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [login, seller, pathname]);

  return (
    <div className={mail ? `${styles.frame} ${styles.frameMail}` : styles.frame}>
      <aside className={styles.nav}>
        <div className={styles.navTop}>
          <p className={styles.brand}><Link href="/">BAZAAR</Link></p>
          <button className={styles.menuToggle} type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
        {seller ? <StoreMark store={store} account={session?.name} /> : (
          <p className={styles.accountLine}>{session?.authenticated ? session.name : "Seller Center"}</p>
        )}
        {seller ? (
          <nav className={menuOpen ? `${styles.sections} ${styles.sectionsOpen}` : styles.sections} aria-label="Seller">
            {SECTIONS.map((section) => (
              <div key={section.title} className={styles.section}>
                <h2>{section.title}</h2>
                <div className={styles.links}>
                  {section.links.map((link) => (
                    <Link key={link.href} href={link.href} aria-current={isCurrent(pathname, link.href) ? "page" : undefined}>
                      <NavIcon name={link.icon} />
                      <span>{link.label}</span>
                      {link.href === "/messages" && unread > 0 ? <span className={styles.navCount}>{unread}</span> : null}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        ) : null}
        {session?.authenticated ? <a className={styles.signOut} href="/api/auth/logout"><NavIcon name="out" /><span>Sign out</span></a> : null}
      </aside>
      <div className={mail ? `${styles.main} ${styles.mainMail}` : styles.main}>
        {login ? children : gate(session, children)}
      </div>
    </div>
  );
}

function StoreMark({ store, account }: { store: StoreProfile | null | undefined; account?: string }) {
  if (store === undefined) {
    return <p className={styles.accountLine}>{account || "Seller Center"}</p>;
  }
  if (!store) {
    return (
      <Link className={styles.storeCard} href="/store">
        <span className={styles.storeMark} aria-hidden="true">+</span>
        <span>
          <strong className={styles.storeName}>No store yet</strong>
          <span className={styles.storeStatus}>Create a store profile</span>
          {account ? <span className={styles.accountLine}>{account}</span> : null}
        </span>
      </Link>
    );
  }
  const logo = store.logoUrl && /^https?:\/\//.test(store.logoUrl) ? store.logoUrl : "";
  return (
    <Link className={styles.storeCard} href="/store">
      {logo ? <img className={styles.storeMark} src={logo} alt="" /> : <span className={styles.storeMark} aria-hidden="true">{initial(store.storeName)}</span>}
      <span>
        <strong className={styles.storeName}>{store.storeName}</strong>
        <span className={styles.storeStatus} data-status={store.status}>{STATUS_LABEL[store.status] || store.status}</span>
        {account ? <span className={styles.accountLine}>{account}</span> : null}
      </span>
    </Link>
  );
}

function initial(name: string) {
  const letter = name.trim().charAt(0).toUpperCase();
  return letter || "S";
}

function isCurrent(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }
  if (href === "/products") {
    return pathname === "/products" || (pathname.startsWith("/products/") && !pathname.startsWith("/products/variants"));
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavIcon({ name }: { name: string }) {
  return (
    <svg className={styles.navIcon} viewBox="0 0 24 24" aria-hidden="true">
      {iconPath(name)}
    </svg>
  );
}

function iconPath(name: string) {
  switch (name) {
    case "dashboard":
      return <><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></>;
    case "performance":
      return <polyline points="4 16 9 11 13 14 20 7" />;
    case "box":
      return <path d="M4 8l8-4 8 4v8l-8 4-8-4zM12 12V20M4.5 8.5L12 12l7.5-3.5" />;
    case "layers":
      return <path d="M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4" />;
    case "archive":
      return <path d="M4 7h16v12H4zM4 7l2-3h12l2 3M10 12h4" />;
    case "bag":
      return <path d="M6 8h12l-1 12H7zM9 8V7a3 3 0 0 1 6 0v1" />;
    case "truck":
      return <path d="M3 7h11v8H3zM14 10h4l3 3v2h-7zM7 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />;
    case "tag":
      return <path d="M4 12l8-8h6v6l-8 8zM16 8h.01" />;
    case "chart":
      return <path d="M4 19V5M4 19h16M8 16v-4M12 16V8M16 16v-6" />;
    case "coins":
      return <ellipse cx="12" cy="8" rx="6" ry="2.5" />;
    case "percent":
      return <path d="M7 17L17 7M8 8h.01M16 16h.01" />;
    case "bank":
      return <path d="M4 10h16M6 10v7M10 10v7M14 10v7M18 10v7M3 17h18M12 4l9 6H3z" />;
    case "star":
      return <path d="M12 4l2.2 4.6L19 9.3l-3.5 3.4.8 4.8L12 15.8 7.7 17.5l.8-4.8L5 9.3l4.8-.7z" />;
    case "chat":
      return <path d="M5 6h14v9H8l-3 3z" />;
    case "house":
      return <path d="M4 11l8-6 8 6v8H4zM10 19v-5h4v5" />;
    case "image":
      return <><rect x="4" y="5" width="16" height="14" rx="1" /><path d="M4 15l4-4 3 3 3-2 6 5" /></>;
    default:
      return <path d="M10 7H6v10h12V7h-4M9 7V5h6v2M12 11v4M10 13h4" />;
  }
}

function gate(session: Session | null, children: React.ReactNode) {
  if (!session) {
    return <p>Checking your session.</p>;
  }
  if (!session.authenticated) {
    return (
      <>
        <h1 className={styles.title}>Sign in to the seller desk.</h1>
        <p className={styles.lede}>Seller Center uses the same Keycloak shop client. The token stays in an HTTP-only cookie.</p>
        <a className={styles.button} href="/api/auth/login?return=/">Continue to sign in</a>
      </>
    );
  }
  if (!isSeller(session.roles)) {
    return (
      <>
        <h1 className={styles.title}>This desk is for a seller.</h1>
        <p className={styles.lede}>The signed-in account does not have the SELLER role. A customer account cannot open a store here.</p>
      </>
    );
  }
  return children;
}
