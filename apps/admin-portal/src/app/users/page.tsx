"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { Badge, Empty, PageHeader, Pager } from "@/components/ui";
import styles from "../admin.module.css";

type User = {
  id: string;
  keycloakSubject: string;
  email: string | null;
  displayName: string | null;
  status: string;
  roles: string[];
};
type Page = { items: User[]; totalItems: number; totalPages: number };

export default function UsersPage() {
  return (
    <Suspense fallback={<p>Loading users.</p>}>
      <UserList />
    </Suspense>
  );
}

function UserList() {
  const initial = useSearchParams().get("q") ?? "";
  const [query, setQuery] = useState(initial);
  const [pageIndex, setPageIndex] = useState(0);
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => {
      const params = new URLSearchParams({ size: "20", page: String(pageIndex) });
      const q = query.trim();
      if (q) {
        params.set("q", q);
      }
      api<Page>(`/api/backend/identity/users?${params}`)
        .then((body) => {
          setPage(body);
          setError(null);
        })
        .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "Users could not load."));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, pageIndex]);

  return (
    <main>
      <PageHeader kicker="Marketplace" title="Users" lede="Manage shop profiles: search by name, email, or subject, then disable or reactivate. A reason is required. Roles stay in Keycloak. This is not the full login directory, and a disabled profile can still call other services with a valid token." />
      <form className={styles.toolbar} onSubmit={(event) => event.preventDefault()}>
        <label>Search
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPageIndex(0); }} placeholder="Name, email, or subject" />
        </label>
      </form>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <p className={styles.note}>{page ? `${page.totalItems} users` : "Loading users."}</p>
      <div className={styles.tableWrap}>
        <table>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr>
          </thead>
          <tbody>
            {page?.items.map((user) => (
              <tr key={user.id}>
                <td><Link href={`/users/${user.id}`}>{user.displayName || user.email || "Unnamed user"}</Link></td>
                <td>{user.email || "—"}</td>
                <td>{user.roles.join(", ") || "—"}</td>
                <td><Badge status={user.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {page && page.items.length === 0 ? <Empty>No profiles match this search.</Empty> : null}
      <Pager page={pageIndex} pages={page?.totalPages ?? 0} onPage={setPageIndex} />
    </main>
  );
}
