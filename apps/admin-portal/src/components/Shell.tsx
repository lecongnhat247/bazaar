"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { isAdmin } from "@/lib/roles";
import styles from "../app/admin.module.css";

export type Session = {
  authenticated: boolean;
  name?: string;
  roles: string[];
};

type LinkItem = { href: string; label: string; icon: IconName };

const GROUPS: { label: string; links: LinkItem[] }[] = [
  {
    label: "Overview",
    links: [
      { href: "/", label: "Dashboard", icon: "home" },
      { href: "/analytics", label: "Analytics", icon: "chart" },
    ],
  },
  {
    label: "Marketplace",
    links: [
      { href: "/sellers", label: "Sellers", icon: "store" },
      { href: "/products", label: "Products", icon: "box" },
      { href: "/categories", label: "Categories", icon: "tag" },
      { href: "/users", label: "Users", icon: "people" },
      { href: "/orders", label: "Orders", icon: "receipt" },
    ],
  },
  {
    label: "Finance",
    links: [
      { href: "/payments", label: "Transactions", icon: "card" },
      { href: "/finance", label: "Ledger", icon: "ledger" },
      { href: "/coupons", label: "Coupons", icon: "ticket" },
    ],
  },
  {
    label: "Platform",
    links: [
      { href: "/campaigns", label: "Campaigns", icon: "bolt" },
      { href: "/audit", label: "Audit", icon: "log" },
    ],
  },
];

const CRUMB: Record<string, string> = {
  analytics: "Analytics",
  sellers: "Sellers",
  products: "Products",
  categories: "Categories",
  users: "Users",
  orders: "Orders",
  payments: "Transactions",
  finance: "Ledger",
  coupons: "Coupons",
  campaigns: "Campaigns",
  audit: "Audit",
};

const SEARCH = [
  ["orders", "Orders", "/orders"],
  ["products", "Products", "/products"],
  ["users", "Users", "/users"],
  ["payments", "Transactions", "/payments"],
] as const;

function current(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession(pathname.startsWith("/login"));
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  const [kind, setKind] = useState<(typeof SEARCH)[number][0]>("orders");
  const [query, setQuery] = useState("");
  const staff = Boolean(session?.authenticated && isAdmin(session.roles));

  useEffect(() => {
    if (!staff) {
      return;
    }
    let cancelled = false;
    api<{ totalItems: number }>("/api/backend/sellers?status=PENDING_APPROVAL&size=1")
      .then((body) => {
        if (!cancelled) {
          setPending(body.totalItems);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPending(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [staff, pathname]);

  function follow(href: string) {
    setMenuOpen(false);
    router.push(href);
  }

  function search(event: FormEvent) {
    event.preventDefault();
    const target = SEARCH.find((item) => item[0] === kind);
    if (!target) {
      return;
    }
    const q = query.trim();
    follow(q ? `${target[2]}?q=${encodeURIComponent(q)}` : target[2]);
  }

  const crumbs = pathname.split("/").filter(Boolean);
  const frameClass = collapsed ? `${styles.frame} ${styles.collapsed}` : styles.frame;

  return (
    <div className={frameClass}>
      <header className={styles.topbar}>
        <p className={styles.brand}><Link href="/" onClick={(event) => { event.preventDefault(); follow("/"); }}>Admin</Link></p>
        {staff ? (
          <button className={styles.menuButton} type="button" aria-expanded={menuOpen} aria-controls="staff-nav" onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? "Close" : "Menu"}
          </button>
        ) : null}
      </header>
      <aside id="staff-nav" className={menuOpen ? `${styles.nav} ${styles.navOpen}` : styles.nav}>
        <div className={styles.navHead}>
          <p className={styles.brand}><Link href="/" onClick={(event) => { event.preventDefault(); follow("/"); }}><span className={styles.mark}>B</span><span className={styles.label}>Admin</span></Link></p>
          <button className={styles.collapse} type="button" aria-pressed={collapsed} onClick={() => setCollapsed((value) => !value)}>
            {collapsed ? "»" : "«"}
          </button>
        </div>
        {staff ? (
          <nav aria-label="Staff">
            {GROUPS.map((group) => (
              <div key={group.label} className={styles.group}>
                <p className={styles.groupLabel}>{group.label}</p>
                <div className={styles.links}>
                  {group.links.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={current(pathname, item.href) ? "page" : undefined}
                      title={item.label}
                      onClick={(event) => { event.preventDefault(); follow(item.href); }}
                    >
                      <Icon name={item.icon} />
                      <span className={styles.label}>{item.label}</span>
                      {item.href === "/sellers" && pending ? <span className={styles.count}>{pending}</span> : null}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        ) : null}
        {session?.authenticated ? (
          <div className={styles.profile}>
            <p className={styles.who}><span className={styles.label}>{session.name || "Admin"}</span><span className={styles.role}>ADMIN</span></p>
            <a className={styles.signOut} href="/api/auth/logout" title="Sign out"><span className={styles.label}>Sign out</span></a>
          </div>
        ) : null}
      </aside>
      <div className={styles.column}>
        <div className={styles.bar}>
          <nav className={styles.crumbs} aria-label="Breadcrumb">
            <Link href="/">Desk</Link>
            {crumbs.map((part, index) => {
              const href = `/${crumbs.slice(0, index + 1).join("/")}`;
              const label = CRUMB[part] || part.slice(0, 8);
              const last = index === crumbs.length - 1;
              return last ? <span key={href} aria-current="page">{label}</span> : <Link key={href} href={href}>{label}</Link>;
            })}
          </nav>
          {staff ? (
            <form className={styles.find} onSubmit={search}>
              <label className={styles.sr} htmlFor="desk-search">Search</label>
              <select aria-label="Search in" value={kind} onChange={(event) => setKind(event.target.value as (typeof SEARCH)[number][0])}>
                {SEARCH.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <input id="desk-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this list" />
              <button className={styles.quiet} type="submit">Search</button>
            </form>
          ) : null}
          <a className={styles.guideLink} href="http://localhost:3000/guide#admin">Guide</a>
        </div>
        <div className={styles.main}>
          {pathname.startsWith("/login") ? children : gate(session, children)}
        </div>
      </div>
    </div>
  );
}

export function useSession(skip = false): Session | null {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    if (skip) {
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
  }, [skip]);
  return session;
}

function gate(session: Session | null, children: React.ReactNode) {
  if (!session) {
    return <p>Checking your session.</p>;
  }
  if (!session.authenticated) {
    return (
      <>
        <h1 className={styles.title}>Sign in to the staff desk.</h1>
        <p className={styles.lede}>Admin Portal uses the same Keycloak shop client. The token stays in an HTTP-only cookie shared by localhost.</p>
        <a className={styles.button} href="/api/auth/login?return=/">Continue to sign in</a>
      </>
    );
  }
  if (!isAdmin(session.roles)) {
    return (
      <>
        <h1 className={styles.title}>This desk is for an administrator.</h1>
        <p className={styles.lede}>The signed-in account needs ADMIN. A seller or customer cannot open this portal.</p>
      </>
    );
  }
  return children;
}

type IconName = "home" | "chart" | "store" | "box" | "tag" | "people" | "receipt" | "card" | "ledger" | "ticket" | "bolt" | "log";

function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, string> = {
    home: "M3 7.5 8 3l5 4.5V13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z",
    chart: "M3 13V8m4 5V5m4 8V7m4 6V3",
    store: "M3 6h10l-1 7H4L3 6Zm1-3h8v3H4V3Z",
    box: "M3 5.5 8 3l5 2.5V12L8 14.5 3 12Z",
    tag: "M3 8.5V3h5.5L13 7.5 7.5 13Z",
    people: "M6 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm6 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM2.5 13c.4-2 1.8-3 3.5-3s3.1 1 3.5 3M10 10c1.2 0 2.4.6 2.8 2",
    receipt: "M4 2.5h8v11l-2-1.2L8 13.5 6 12.3 4 13.5Z",
    card: "M2.5 4.5h11v7h-11Zm0 2.5h11",
    ledger: "M4 2.5h8v11H4Zm2 3h4M6 8h4M6 10.5h2",
    ticket: "M2.5 5.5h11v2a1.5 1.5 0 0 0 0 3v2h-11v-2a1.5 1.5 0 0 0 0-3Z",
    bolt: "M9 2 4 9h3l-1 5 6-8H9Z",
    log: "M3 3.5h10M3 8h10M3 12.5h6",
  };
  return (
    <svg className={styles.icon} viewBox="0 0 16 16" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
