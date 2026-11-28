"use client";

import { useState, type FormEvent } from "react";
import { postJson, request } from "./lost-found-request";

export function ClaimForm({ itemId, onSubmitted }: { itemId: string; onSubmitted: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const description = new FormData(event.currentTarget).get("description");
    setSaving(true);
    setError("");
    try {
      await request(`/api/lost-found/items/${itemId}/claims`, postJson({ description }));
      onSubmitted();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-4 border-t border-[var(--color-border)] pt-5" onSubmit={(event) => void submit(event)}>
      <label className="ui-field min-w-0">Ownership evidence
        <textarea name="description" required maxLength={2000} rows={3} className="ui-textarea" />
      </label>
      <p className="text-sm text-[var(--color-muted)]">Describe details that would help the Warden verify ownership. Leave out contact information.</p>
      <button className="ui-button ui-button--primary justify-self-start" disabled={saving}>
        {saving ? "Submitting…" : "Submit claim"}
      </button>
      {error && <p className="ui-feedback ui-feedback--error" role="alert">{error}</p>}
    </form>
  );
}
