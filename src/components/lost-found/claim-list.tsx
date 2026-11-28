"use client";

import { useEffect, useState } from "react";
import { formatKarachiDateTime } from "../../business/modules/schedules/personal-schedule-time";
import { postJson, request } from "./lost-found-request";

type ClaimStatus = "PENDING" | "APPROVED" | "REJECTED";
type Claim = {
  id: string;
  description: string;
  status: ClaimStatus;
  reviewedAt: string | null;
  handoverAt: string | null;
  item: { id: string; title: string; status: string; description?: string; location?: string; eventDate?: string };
  claimant?: { fullName: string };
};
type Results = { claims: Claim[]; nextCursor: string | null };
type Action = "APPROVED" | "REJECTED" | "HANDOVER";

const button = "ui-button";
const wardenEndpoint = "/api/warden/lost-found/claims";

export function ClaimList({ warden = false, revision = 0 }: { warden?: boolean; revision?: number }) {
  const [filter, setFilter] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (filter) query.set("status", filter);
    if (cursor) query.set("cursor", cursor);
    const endpoint = warden ? wardenEndpoint : "/api/lost-found/claims/mine";
    setResults(null);
    setError("");
    request<Results>(`${endpoint}?${query}`, { signal: controller.signal })
      .then((value) => { if (!controller.signal.aborted) setResults(value); })
      .catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [warden, filter, cursor, revision, reload]);

  async function act(id: string, action: Action) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const handover = action === "HANDOVER";
      const endpoint = `${wardenEndpoint}/${id}/${handover ? "handover" : "review"}`;
      await request(endpoint, handover ? { method: "POST" } : postJson({ decision: action }));
      setNotice(handover ? "Handover recorded." : action === "APPROVED" ? "Claim approved." : "Claim rejected.");
      setReload((current) => current + 1);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3" aria-label={warden ? "Lost & Found claim queue" : "My claims"}>
      <h2 className="text-lg font-semibold text-[var(--color-brand)]">{warden ? "Lost & Found claim queue" : "My claims"}</h2>
      {warden && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="ui-field min-w-0">Claim status
            <select className="ui-select" value={filter} onChange={(event) => {
              setFilter(event.target.value);
              setCursor(null);
            }}>
              <option value="">All claims</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </label>
          <button className={button} type="button" disabled={busy} onClick={() => setReload((current) => current + 1)}>Refresh claims</button>
        </div>
      )}
      {notice && <p className="ui-feedback ui-feedback--success" role="status">{notice}</p>}
      {error && <p className="ui-feedback ui-feedback--error" role="alert">{error}</p>}
      {!results && !error && <p className="ui-feedback ui-feedback--info" role="status">Loading claims…</p>}
      {results?.claims.length === 0 && <p>No claims to show.</p>}
      <ul className="space-y-2">
        {results?.claims.map((claim) => (
          <li key={claim.id} className="ui-panel min-w-0 space-y-4 break-words p-5 sm:p-6">
            <h3 className="text-base font-semibold text-[var(--color-brand)]">{claim.item.title}</h3>
            <p className="ui-status capitalize">{claim.status.toLowerCase()} · Item {claim.item.status.toLowerCase()}</p>
            {warden && (
              <>
                <p>Claimant {claim.claimant?.fullName}</p>
                <p>{claim.item.location} · {claim.item.eventDate?.slice(0, 10)}</p>
                <p>{claim.item.description}</p>
              </>
            )}
            <p className="whitespace-pre-wrap break-words">{claim.description}</p>
            {claim.reviewedAt && <p>Reviewed {formatKarachiDateTime(claim.reviewedAt)}</p>}
            {claim.handoverAt && <p>Handed over {formatKarachiDateTime(claim.handoverAt)}</p>}
            {warden && claim.status === "PENDING" && claim.item.status === "OPEN" && (
              <div className="flex flex-wrap gap-3">
                <button className="ui-button ui-button--primary" type="button" disabled={busy} onClick={() => void act(claim.id, "APPROVED")}>Approve claim</button>
                <button className="ui-button ui-button--danger" type="button" disabled={busy} onClick={() => void act(claim.id, "REJECTED")}>Reject claim</button>
              </div>
            )}
            {warden && claim.status === "APPROVED" && claim.item.status === "CLAIMED" && !claim.handoverAt && (
              <button className="ui-button ui-button--primary" type="button" disabled={busy} onClick={() => void act(claim.id, "HANDOVER")}>Record handover</button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        {cursor && <button className={button} type="button" onClick={() => setCursor(null)}>First page</button>}
        {results?.nextCursor && <button className={button} type="button" onClick={() => setCursor(results.nextCursor)}>Next page</button>}
      </div>
    </section>
  );
}
