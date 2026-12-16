"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { useShop } from "@/components/ShopProvider";
import {
  chooseAddress,
  discardAddress,
  getAddressSnapshot,
  getPreferenceSnapshot,
  getRecentSnapshot,
  getServerAddresses,
  getServerPreferences,
  getServerRecent,
  saveAddress,
  savePreference,
  subscribeAddresses,
  subscribePreferences,
  subscribeRecent,
  type AddressDraft,
} from "@/lib/account";
import { money } from "@/lib/money";
import { tierName } from "@/lib/offers";
import styles from "@/app/shop.module.css";

type Session = { authenticated: boolean; guest?: boolean; name?: string };

type Profile = {
  email?: string | null;
  displayName?: string;
  status?: string;
  roles?: string[];
};

const blankAddress: AddressDraft = {
  label: "",
  recipient: "",
  line1: "",
  city: "",
  region: "",
  postalCode: "",
  country: "",
};

export function AccountView() {
  const shop = useShop();
  const router = useRouter();
  const addresses = useSyncExternalStore(subscribeAddresses, getAddressSnapshot, getServerAddresses);
  const recent = useSyncExternalStore(subscribeRecent, getRecentSnapshot, getServerRecent);
  const preferences = useSyncExternalStore(subscribePreferences, getPreferenceSnapshot, getServerPreferences);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [draft, setDraft] = useState<AddressDraft>(blankAddress);
  const [addressError, setAddressError] = useState("");
  const [department, setDepartment] = useState("");
  const [loyalty, setLoyalty] = useState<{ points: number; lifetimePoints: number; tier: string; referralCode: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/session", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json() as Promise<Session>)
      .then(async (body) => {
        setSession(body);
        if (!body.authenticated) {
          return;
        }
        const profileResponse = await fetch("/api/identity/me", { cache: "no-store", signal: controller.signal });
        if (!profileResponse.ok) {
          setProfileError("The profile could not be loaded.");
          return;
        }
        const loaded = (await profileResponse.json()) as Profile;
        setProfile(loaded);
        setDisplayName(loaded.displayName ?? "");
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/loyalty", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        setLoyalty(await response.json());
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setDepartment(preferences.categoryId);
  }, [preferences.categoryId]);

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError("");
    setProfileNotice("");
    const response = await fetch("/api/identity/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName }),
    });
    if (!response.ok) {
      setProfileError("The display name was not saved.");
      return;
    }
    const loaded = (await response.json()) as Profile;
    setProfile(loaded);
    setDisplayName(loaded.displayName ?? "");
    setProfileNotice("Display name saved.");
  }

  function addShippingAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = saveAddress(draft);
    if (reason) {
      setAddressError(reason);
      return;
    }
    setDraft(blankAddress);
    setAddressError("");
  }

  return (
    <section className={styles.page}>
      <p className={styles.kicker}>Account</p>
      <h1 className={styles.title}>Your profile</h1>

      <div className={styles.panel}>
        <h2>Profile</h2>
        {session == null ? <p className={styles.muted}>Checking your session…</p> : null}
        {session && !session.authenticated ? (
          <p className={styles.muted}>
            Sign in to keep your display name with the account.
            {session.guest ? " This browser already has a guest checkout." : ""}
          </p>
        ) : null}
        {session && !session.authenticated ? <Link className={styles.button} href="/login?return=/account">Sign in</Link> : null}
        {session?.authenticated && !profile && !profileError ? <p className={styles.muted}>Loading profile…</p> : null}
        {profile ? (
          <form className={styles.form} onSubmit={saveName}>
            <p className={styles.muted}>Email {profile.email || "is not in this session yet."}</p>
            <p className={styles.muted}>Status {profile.status ?? "unknown"}{profile.roles?.length ? ` · ${profile.roles.join(", ")}` : ""}</p>
            <label>
              Display name
              <input className={styles.input} value={displayName} maxLength={120} onChange={(event) => setDisplayName(event.target.value)} />
            </label>
            {profileError ? <p className={styles.error}>{profileError}</p> : null}
            {profileNotice ? <p className={styles.muted}>{profileNotice}</p> : null}
            <button className={styles.button} type="submit" disabled={displayName.trim() === ""}>Save display name</button>
          </form>
        ) : null}
        {profileError && !profile ? <p className={styles.error}>{profileError}</p> : null}
      </div>

      <div className={styles.panel}>
        <h2>Points</h2>
        {loyalty ? (
          <>
            <p>{tierName(loyalty.tier)} · {loyalty.points} points · {loyalty.lifetimePoints} lifetime</p>
            <p className={styles.muted}>Referral code {loyalty.referralCode}. Share it yourself. No email is sent. Silver starts at 200 lifetime points and Gold at 500.</p>
          </>
        ) : (
          <p className={styles.muted}>Sign in, or continue a guest checkout, to see points. A confirmed order adds one point per whole dollar paid.</p>
        )}
      </div>

      <div className={styles.panel}>
        <h2>Shipping addresses</h2>
        <p className={styles.muted}>Saved in this browser, up to five. Checkout shows the preferred address and does not book a carrier or add a shipping fee.</p>
        {addresses.length === 0 ? <p className={styles.muted}>No address yet.</p> : null}
        {addresses.map((address) => (
          <div key={address.id} className={styles.line}>
            <span>
              <strong>{address.label}</strong>
              {address.preferred ? " · Preferred" : ""}
              <br />
              {address.recipient}, {address.line1}, {address.city}
              {address.region ? `, ${address.region}` : ""}
              {address.postalCode ? ` ${address.postalCode}` : ""}
              , {address.country}
            </span>
            <span className={styles.chips}>
              {address.preferred ? null : <button className={styles.buttonQuiet} type="button" onClick={() => chooseAddress(address.id)}>Prefer</button>}
              <button className={styles.buttonQuiet} type="button" onClick={() => discardAddress(address.id)}>Remove</button>
            </span>
          </div>
        ))}
        <form className={styles.form} onSubmit={addShippingAddress}>
          <label>Label<input className={styles.input} value={draft.label} maxLength={40} onChange={(event) => setDraft({ ...draft, label: event.target.value })} /></label>
          <label>Recipient<input className={styles.input} value={draft.recipient} maxLength={80} onChange={(event) => setDraft({ ...draft, recipient: event.target.value })} /></label>
          <label>Street<input className={styles.input} value={draft.line1} maxLength={120} onChange={(event) => setDraft({ ...draft, line1: event.target.value })} /></label>
          <label>City<input className={styles.input} value={draft.city} maxLength={80} onChange={(event) => setDraft({ ...draft, city: event.target.value })} /></label>
          <label>Region<input className={styles.input} value={draft.region} maxLength={80} onChange={(event) => setDraft({ ...draft, region: event.target.value })} /></label>
          <label>Postal code<input className={styles.input} value={draft.postalCode} maxLength={20} onChange={(event) => setDraft({ ...draft, postalCode: event.target.value })} /></label>
          <label>Country<input className={styles.input} value={draft.country} maxLength={80} onChange={(event) => setDraft({ ...draft, country: event.target.value })} /></label>
          {addressError ? <p className={styles.error}>{addressError}</p> : null}
          <button className={styles.button} type="submit">Save address</button>
        </form>
      </div>

      <div className={styles.panel}>
        <h2>Recently viewed</h2>
        <p className={styles.muted}>Products you opened on this browser. The home shelf uses the recommendation service and stays empty until that service has views.</p>
        {recent.length === 0 ? <p className={styles.muted}>No products viewed yet.</p> : null}
        <div className={styles.grid}>
          {recent.map((product) => (
            <Link key={product.id} className={styles.card} href={`/products/${product.id}`}>
              {product.image ? <img className={styles.photo} src={product.image} alt="" /> : null}
              <span>{product.name}</span>
              <span>{money(product.price, product.currency)}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className={styles.panel}>
        <h2>Shopping preferences</h2>
        <p className={styles.muted}>One preferred department, saved in this browser. It does not change prices.</p>
        <form className={styles.form} onSubmit={(event) => { event.preventDefault(); savePreference(department); }}>
          <label>
            Department
            <select className={styles.select} value={department} onChange={(event) => setDepartment(event.target.value)}>
              <option value="">No preference</option>
              {shop.categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
          <button className={styles.button} type="submit">Save preference</button>
          <button
            className={styles.buttonQuiet}
            type="button"
            disabled={preferences.categoryId === ""}
            onClick={() => {
              shop.setCategoryId(preferences.categoryId);
              router.push("/");
            }}
          >
            Shop this department
          </button>
        </form>
      </div>
    </section>
  );
}
