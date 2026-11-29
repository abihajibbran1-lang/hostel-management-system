"use client";

import { fetchWithTimeout as fetch, SESSION_EXPIRED_MESSAGE } from "../../shared/api/client-fetch.ts";

import { useCallback, useEffect, useState } from "react";

type Case = {
  id: string;
  category: string;
  roomNumber: string;
  description: string;
  urgencyFlag: boolean;
  submittedAt: string;
  originalComplaintId: string | null;
  disagreementReason: string | null;
  autoEscalatedAt: string | null;
  manualEscalationRequestedAt: string | null;
};

export function ManagerComplaintQueue() {
  const [cases, setCases] = useState<Case[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState<Case | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (next?: string) => {
    setLoading(true);
    setError("");
    try {
      const query = next ? `?cursor=${encodeURIComponent(next)}` : "";
      const response = await fetch(`/api/manager/complaints${query}`, { cache: "no-store" });
      if (!response.ok) {
        setError(response.status === 401 || response.status === 403
          ? "Sign in as a Manager to view this queue." : "Could not load escalated complaints.");
        return;
      }
      const { data } = await response.json() as { data: { complaints: Case[]; nextCursor: string | null } };
      setCases((previous) => next ? [...previous, ...data.complaints] : data.complaints);
      setCursor(data.nextCursor);
    } catch {
      setError("Could not load escalated complaints.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function open(id: string) {
    setError("");
    setSelected(null);
    setLoading(true);
    try {
      const response = await fetch(`/api/manager/complaints/${id}`, { cache: "no-store" });
      if (!response.ok) {
        setError(response.status === 401 ? SESSION_EXPIRED_MESSAGE : "This complaint could not be opened.");
        return;
      }
      const { data } = await response.json() as { data: { complaint: Case } };
      setSelected(data.complaint);
    } catch {
      setError("This complaint could not be opened.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:p-8">
      <h1 className="text-[var(--color-brand)]">Escalated complaints</h1>
      {loading && <p role="status" className="ui-feedback ui-feedback--info">Loading…</p>}
      {error && <p role="alert" className="ui-feedback ui-feedback--error">{error}</p>}
      {!loading && !error && !cases.length && <p className="ui-panel py-8 text-sm text-[var(--color-muted)]">No escalated complaints assigned to you.</p>}
      <ul className="space-y-3">
        {cases.map((item) => <li key={item.id} className="min-w-0">
          <button type="button" disabled={loading} className="ui-button w-full justify-start break-all px-5 py-4 text-left" onClick={() => void open(item.id)}>
            {item.category} · Room {item.roomNumber} · {item.id}
          </button>
        </li>)}
      </ul>
      {cursor && <button type="button" disabled={loading} className="ui-button" onClick={() => void load(cursor)}>Load more</button>}
      {selected && (
        <article className="ui-panel min-w-0 space-y-4 break-words p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[var(--color-brand)]">{selected.category} · Room {selected.roomNumber}</h2>
          <p className="whitespace-pre-wrap text-sm">{selected.description}</p>
          <p className={selected.urgencyFlag ? "ui-status ui-status--warning" : "ui-status"}>{selected.urgencyFlag ? "Marked urgent" : "Standard urgency"}</p>
          <p className="text-sm">{selected.autoEscalatedAt ? "Escalated automatically" : "Escalated by student"}</p>
          <p className="ui-meta tabular-nums">Submitted {new Date(selected.submittedAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
          {selected.originalComplaintId && <p className="break-all text-xs text-[var(--color-muted)]">Original complaint: {selected.originalComplaintId}</p>}
          {selected.disagreementReason && <p className="border-t border-[var(--color-border)] pt-4 text-sm">Reason for disagreement: {selected.disagreementReason}</p>}
        </article>
      )}
    </main>
  );
}
