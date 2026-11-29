"use client";

import { fetchWithTimeout as fetch } from "../../shared/api/client-fetch.ts";

import { useState, type FormEvent } from "react";

export function SignInForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      if (response.ok) {
        window.location.replace("/");
        return;
      }
      setError(response.status === 400 || response.status === 401
        ? "Check your email and password and try again."
        : "Sign-in is unavailable. Try again later.");
    } catch {
      setError("Sign-in is unavailable. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form method="post" className="sign-in-form" onSubmit={signIn}>
      <label className="ui-field">
        Email
        <input name="email" type="email" autoComplete="username" required
          className="ui-input" />
      </label>
      <label className="ui-field">
        Password
        <input name="password" type="password" autoComplete="current-password" required
          className="ui-input" />
      </label>
      {error && <p role="alert" className="ui-feedback ui-feedback--error">{error}</p>}
      <button disabled={busy} className="ui-button ui-button--primary sign-in-submit">
        {busy ? "Signing in…" : "Sign in"}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
    </form>
  );
}
