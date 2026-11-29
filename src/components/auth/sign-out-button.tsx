"use client";

import { fetchWithTimeout as fetch } from "../../shared/api/client-fetch.ts";

import { useState } from "react";

export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function signOut() {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (response.ok) {
        window.location.replace("/login");
        return;
      }
      setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" disabled={busy} onClick={() => void signOut()} className="ui-button ui-button--text shell-sign-out">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4H4v16h5M14 8l4 4-4 4M8 12h12" /></svg>
        {busy ? "Signing out…" : "Sign out"}
      </button>
      {error && <span role="alert" className="shell-sign-out-error">Could not sign out. Try again.</span>}
    </>
  );
}
