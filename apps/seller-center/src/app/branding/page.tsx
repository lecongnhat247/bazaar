"use client";

import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import type { StoreProfile } from "@/lib/types";
import styles from "../seller.module.css";

export default function BrandingPage() {
  const [store, setStore] = useState<StoreProfile | null | undefined>(undefined);
  const [logoUrl, setLogoUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<StoreProfile>("/api/backend/sellers/me")
      .then((body) => {
        if (!cancelled) {
          setStore(body);
          setLogoUrl(body.logoUrl ?? "");
        }
      })
      .catch((caught: unknown) => {
        if (cancelled) {
          return;
        }
        if (caught instanceof ApiError && caught.status === 404) {
          setStore(null);
          return;
        }
        setError(caught instanceof Error ? caught.message : "The store could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!store) {
      return;
    }
    setError(null);
    setSaved(null);
    const nextLogo = logoUrl.trim();
    if (nextLogo && !/^https?:\/\//.test(nextLogo)) {
      setError("The logo address must start with http:// or https://.");
      return;
    }
    setPending(true);
    try {
      const next = await api<StoreProfile>("/api/backend/sellers/me/store", {
        method: "PATCH",
        body: JSON.stringify({
          storeName: store.storeName,
          description: store.description ?? "",
          logoUrl: nextLogo,
          contactEmail: store.contactEmail ?? "",
          phone: store.phone ?? "",
        }),
      });
      setStore(next);
      setLogoUrl(next.logoUrl ?? "");
      setSaved(nextLogo ? "Logo saved." : "Logo removed.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The logo could not be saved.");
    } finally {
      setPending(false);
    }
  }

  if (store === undefined && !error) {
    return <p>Loading branding.</p>;
  }

  return (
    <main>
      <p className={styles.kicker}>Store branding</p>
      <h1 className={styles.title}>Logo</h1>
      <p className={styles.lede}>The store name and contact details stay on the store profile. This page changes only the logo address.</p>
      {!store ? <p>Create the store profile before adding a logo.</p> : null}
      {store ? (
        <form className={styles.form} onSubmit={submit}>
          <label>
            Logo address
            <input value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} placeholder="https://" disabled={store.status === "SUSPENDED" || store.status === "REJECTED"} />
          </label>
          {logoUrl.trim().startsWith("http://") || logoUrl.trim().startsWith("https://") ? (
            <img className={styles.photo} src={logoUrl.trim()} alt="Store logo" />
          ) : null}
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          {saved ? <p className={styles.good} role="status">{saved}</p> : null}
          {store.status === "SUSPENDED" || store.status === "REJECTED" ? <p>This store cannot be edited while it is {store.status}.</p> : (
            <button className={styles.button} type="submit" disabled={pending}>{pending ? "Saving…" : "Save logo"}</button>
          )}
        </form>
      ) : null}
      {error && !store ? <p className={styles.error} role="alert">{error}</p> : null}
    </main>
  );
}
