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
    <form className="space-y-2 border-t border-slate-200 pt-3" onSubmit={(event) => void submit(event)}>
      <label className="block">Ownership evidence
        <textarea name="description" required maxLength={2000} rows={3} className="block w-full rounded border border-slate-400 p-2" />
      </label>
      <p className="text-sm text-slate-600">Describe details that would help the Warden verify ownership. Leave out contact information.</p>
      <button className="rounded border border-slate-400 bg-white px-3 py-2 disabled:opacity-50" disabled={saving}>
        {saving ? "Submitting…" : "Submit claim"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
