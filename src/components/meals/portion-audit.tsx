"use client";

import { fetchWithTimeout as fetch, SESSION_EXPIRED_MESSAGE } from "../../shared/api/client-fetch.ts";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MEAL_LABELS } from "../../business/modules/meals/menu-contract.ts";

type Meal = keyof typeof MEAL_LABELS;
type Audit = { recordedBy: string; recordedAt: string; expectedPortions: number; observedPortions: number; description: string | null; passed: boolean; discrepancyId: string | null };
type Log = { id: string; name: string; mealType: Meal; portionCount: number; loggedBy: string; loggedAt: string; audit: Audit | null };
type PageData = { logs: Log[]; items?: { mealType: Meal; name: string }[] };
const input = "ui-input";
const button = "ui-button ui-button--primary justify-self-start";

function today() {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts();
  return ["year", "month", "day"].map((field) => parts.find(({ type }) => type === field)?.value).join("-");
}

function localTime(value: string) {
  return new Date(value).toLocaleString("en-PK", { timeZone: "Asia/Karachi" });
}

async function send<T>(path: string, options?: RequestInit) {
  const response = await fetch(path, { cache: "no-store", ...options });
  const body = await response.json() as { data: T; error?: { message?: string; details?: { message: string }[] } };
  if (response.status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
  if (!response.ok) throw new Error(body.error?.details?.[0]?.message ?? body.error?.message ?? "Request failed.");
  return body.data;
}

export function PortionAuditPage({ kitchen }: { kitchen: boolean }) {
  const path = kitchen ? "/api/kitchen/portion-logs" : "/api/warden/portion-logs";
  const [date, setDate] = useState(today);
  const [data, setData] = useState<PageData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const retry = useRef<{ body: string; id: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    if (!date) return;
    send<PageData>(`${path}?date=${encodeURIComponent(date)}`, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setData(result); })
      .catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [date, path, refresh]);

  async function save(event: FormEvent<HTMLFormElement>, id?: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let payload: object;
      if (id) {
        payload = { observedPortions: Number(fields.get("observedPortions")), description: fields.get("description") };
      } else {
        const allocation = { date, mealType: fields.get("mealType"), portionCount: Number(fields.get("portionCount")) };
        const body = JSON.stringify(allocation);
        if (retry.current?.body !== body) retry.current = { body, id: crypto.randomUUID() };
        payload = { ...allocation, requestId: retry.current.id };
      }
      const { log } = await send<{ log: Log }>(id ? `${path}/${id}/audit` : path, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
      });
      if (!id) retry.current = null;
      setNotice(id ? (log.audit?.passed ? "Audit passed." : "Audit failed. Discrepancy recorded.") : "Portion allocation logged.");
      form.reset();
      setRefresh((value) => value + 1);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:p-8">
      <h1 className="text-[var(--color-brand)]">{kitchen ? "Meal portion logs" : "Meal portion audits"}</h1>
      <label className="ui-field max-w-xs">Meal date<input className={input} type="date" value={date} disabled={busy} onChange={(event) => {
        setNotice(""); setDate(event.currentTarget.value);
      }} /></label>
      {notice && <p className="ui-feedback ui-feedback--success" role="status">{notice}</p>}
      {error && <p className="ui-feedback ui-feedback--error" role="alert">{error}</p>}
      {date && !data && !error && <p className="ui-feedback ui-feedback--info" role="status">Loading portion logs…</p>}
      {kitchen && data && (data.items?.length ? (
        <form method="post" className="ui-panel grid max-w-2xl gap-4 p-5 sm:p-6" onSubmit={(event) => void save(event)}>
          <h2 className="text-lg font-semibold text-[var(--color-brand)]">Log an allocation</h2>
          <label className="ui-field min-w-0">Published meal<select className="ui-select" name="mealType" required>
            {data.items.map(({ mealType, name }) => <option key={mealType} value={mealType}>{MEAL_LABELS[mealType]} · {name}</option>)}
          </select></label>
          <label className="ui-field min-w-0">Planned portions<input className={input} type="number" name="portionCount" min={1} max={2147483647} required /></label>
          <button className={button} disabled={busy}>Log allocation</button>
        </form>
      ) : <p>No published meals for this date.</p>)}
      {data && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[var(--color-brand)]">Recorded allocations</h2>
          {!data.logs.length && <p>No portion logs for this date.</p>}
          {data.logs.map((log) => (
            <article key={log.id} className="ui-panel min-w-0 space-y-3 break-words p-5 sm:p-6">
              <h3 className="text-base font-semibold text-[var(--color-brand)]">{MEAL_LABELS[log.mealType]} · {log.name}</h3>
              <p className="break-all text-xs text-[var(--color-muted)]">Log {log.id}</p>
              <p>{log.portionCount} planned portions</p>
              <p className="break-words text-xs text-[var(--color-muted)]">Logged by {log.loggedBy} · {localTime(log.loggedAt)}</p>
              {log.audit ? (
                <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
                  <p className={log.audit.passed ? "ui-feedback ui-feedback--success" : "ui-feedback ui-feedback--warning"}>{log.audit.passed ? "Passed" : "Failed"} · {log.audit.expectedPortions} expected · {log.audit.observedPortions} observed</p>
                  <p className="break-words text-xs text-[var(--color-muted)]">Audited by {log.audit.recordedBy} · {localTime(log.audit.recordedAt)}</p>
                  {log.audit.description && <p>{log.audit.description}</p>}
                  {log.audit.discrepancyId && <p>Discrepancy {log.audit.discrepancyId}</p>}
                </div>
              ) : kitchen ? <p>Awaiting Warden audit.</p> : (
                <form method="post" className="grid max-w-xl gap-4 border-t border-[var(--color-border)] pt-4" onSubmit={(event) => void save(event, log.id)}>
                  <label className="ui-field min-w-0">Observed portions<input className={input} type="number" name="observedPortions" min={0} max={2147483647} required /></label>
                  <label className="ui-field min-w-0">Audit note (optional)<textarea className="ui-textarea min-h-24" name="description" maxLength={2000} /></label>
                  <button className={button} disabled={busy}>Record final audit</button>
                </form>
              )}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
