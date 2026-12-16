"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import styles from "@/app/shop.module.css";

export function LoginForm() {
  const params = useSearchParams();
  const returnTo = params.get("return") ?? "/";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(params.get("error") === "auth" ? "Sign-in did not complete." : "");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, return: returnTo }),
      });
      const body = (await response.json()) as { redirect?: string; error?: string };
      if (!response.ok || !body.redirect) {
        setError(body.error ?? "Email or password is wrong.");
        setPending(false);
        return;
      }
      window.location.assign(body.redirect);
    } catch {
      setError("Email or password is wrong.");
      setPending(false);
    }
  }

  return (
    <section className={styles.page}>
      <p className={styles.kicker}>Account</p>
      <h1 className={styles.title}>Sign in</h1>
      <form className={styles.form} onSubmit={submit}>
        <label>
          Email or username
          <input className={styles.input} name="username" autoComplete="username" value={username} maxLength={320} onChange={(event) => setUsername(event.target.value)} />
        </label>
        <label>
          Password
          <input className={styles.input} name="password" type="password" autoComplete="current-password" value={password} maxLength={200} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {error ? <p className={styles.error}>{error}</p> : null}
        <button className={styles.button} type="submit" disabled={pending || username.trim() === "" || password === ""}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <div className={styles.panel}>
        <h2>Google</h2>
        <p className={styles.muted}>Google sign-in is not connected. This local shop has no Google client, so there is no Google account to accept.</p>
        <p className={styles.muted}>The password stays in Keycloak. This page does not store it.</p>
        <a className={styles.buttonQuiet} href={`/api/auth/login?return=${encodeURIComponent(returnTo)}`}>Open the Keycloak sign-in page</a>
      </div>
    </section>
  );
}
