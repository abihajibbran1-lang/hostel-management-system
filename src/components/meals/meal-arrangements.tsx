"use client";

import { fetchWithTimeout as fetch, SESSION_EXPIRED_MESSAGE } from "../../shared/api/client-fetch.ts";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MEAL_LABELS, MEAL_TYPES } from "../../business/modules/meals/menu-contract.ts";

type Meal = keyof typeof MEAL_LABELS;
type Window = { mealType: Meal; opensAt: string; closesAt: string };
type Ticket = { id: string; mealType: Meal; studentId?: string; status: string; items: { name: string; portionCount: number }[] };
type Notice = { id: string; mealType: Meal; studentId?: string; explanation: string; reservationId: string | null };
type Arrangements = { tickets: Ticket[]; notices: Notice[]; windows: Window[] };
const input = "ui-input";
const button = "ui-button ui-button--primary justify-self-start";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { cache: "no-store", ...options });
  const body = await response.json() as { data: T; error?: { message: string; details?: { message: string }[] } };
  if (response.status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
  if (!response.ok) throw new Error(body.error?.details?.[0]?.message ?? body.error?.message ?? "Request failed.");
  return body.data;
}

function send<T>(path: string, body: unknown, method = "POST") {
  return request<T>(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

const pathByRole = {
  student: "/api/meals/reservations/mine",
  kitchen: "/api/kitchen/meal-arrangements",
  warden: "/api/warden/meal-arrangements",
};

function karachiToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts();
  const value = (name: string) => parts.find(({ type }) => type === name)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function MealArrangements({ role }: { role: keyof typeof pathByRole }) {
  const [date, setDate] = useState(karachiToday);
  const [mealType, setMealType] = useState<Meal>("BREAKFAST");
  const [data, setData] = useState<Arrangements | null>(null);
  const [items, setItems] = useState<{ mealType: Meal; name: string }[]>([]);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const noticeRequest = useRef<{ body: string; id: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setItems([]);
    setError("");
    if (!date) return;

    const query = `?date=${encodeURIComponent(date)}`;
    request<Arrangements>(pathByRole[role] + query, { signal: controller.signal })
      .then((value) => { if (!controller.signal.aborted) setData(value); })
      .catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); });
    if (role === "student") {
      request<{ items: typeof items }>("/api/meals/menu" + query, { signal: controller.signal })
        .then((value) => { if (!controller.signal.aborted) setItems(value.items); })
        .catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); });
    }
    return () => controller.abort();
  }, [role, date, refresh]);

  async function action(event: FormEvent<HTMLFormElement>, kind: "approval" | "reservation" | "notice") {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const slot = { date, mealType };
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      if (kind === "approval") {
        if (!fields.get("verified")) throw new Error("Confirm that you verified the university commitment.");
        await send("/api/warden/meal-approvals", { ...slot, studentId: fields.get("studentId") });
        setFeedback("Commitment approval recorded.");
      } else if (kind === "reservation") {
        const { ticket } = await send<{ ticket: Ticket }>("/api/meals/reservations", slot);
        setFeedback(`Reservation confirmed. Ticket ${ticket.id}.`);
      } else {
        const linked = fields.get("reservationId");
        const notice = { ...slot, explanation: fields.get("explanation"), ...(linked ? { reservationId: linked } : {}) };
        const body = JSON.stringify(notice);
        if (noticeRequest.current?.body !== body) noticeRequest.current = { body, id: crypto.randomUUID() };
        await send("/api/meals/collection-notices", { ...notice, requestId: noticeRequest.current.id });
        noticeRequest.current = null;
        setFeedback("Collection notice sent to Kitchen Staff.");
      }
      form.reset();
      setRefresh((value) => value + 1);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const slot = items.find((item) => item.mealType === mealType);
  const ticket = data?.tickets.find((item) => item.mealType === mealType);
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:p-8">
      <h1 className="text-[var(--color-brand)]">{role === "student" ? "My meal arrangements" : "Meal arrangements"}</h1>
      <label className="ui-field max-w-xs">Meal date<input className={input} type="date" value={date} disabled={busy} onChange={(event) => {
        setFeedback(""); setDate(event.currentTarget.value);
      }} /></label>
      {feedback && <p className="ui-feedback ui-feedback--success" role="status">{feedback}</p>}
      {error && <p className="ui-feedback ui-feedback--error" role="alert">{error}</p>}
      {date && !data && !error && <p className="ui-feedback ui-feedback--info" role="status">Loading meal arrangements…</p>}
      {data && role !== "kitchen" && (
        <label className="ui-field max-w-xs">Meal<select className="ui-select" value={mealType} disabled={busy} onChange={(event) => setMealType(event.currentTarget.value as Meal)}>
          {MEAL_TYPES.map((meal) => <option key={meal} value={meal}>{MEAL_LABELS[meal]}</option>)}
        </select></label>
      )}
      {role === "student" && data && (
        <div className="ui-panel space-y-5 p-5 sm:p-6">
          {slot ? <p>{MEAL_LABELS[mealType]}: {slot.name}</p> : <p>No published menu entry for this meal.</p>}
          <p>Reservations close at 9 p.m. Karachi time the previous day and require Warden approval.</p>
          {slot && !ticket && <form method="post" onSubmit={(event) => void action(event, "reservation")}>
            <button className={button} disabled={busy}>Reserve this meal</button>
          </form>}
          {slot && <form method="post" className="grid gap-4 border-t border-[var(--color-border)] pt-5" onSubmit={(event) => void action(event, "notice")}>
            <h2 className="text-lg font-semibold text-[var(--color-brand)]">Advance collection notice</h2>
            <p>Send at least one hour before the collection window opens.</p>
            <label className="ui-field min-w-0">Explanation<textarea className="ui-textarea min-h-24" name="explanation" required maxLength={500} /></label>
            {ticket && <label className="ui-field min-w-0">Reservation<select className="ui-select" name="reservationId">
              <option value="">No reservation reference</option><option value={ticket.id}>Link the reservation for this meal</option>
            </select></label>}
            <button className={button} disabled={busy}>Send collection notice</button>
          </form>}
        </div>
      )}
      {role === "warden" && data && (
        <form method="post" className="ui-panel min-w-0 space-y-4 p-5" onSubmit={(event) => void action(event, "approval")}>
          <h2 className="text-lg font-semibold text-[var(--color-brand)]">Approve a meal commitment</h2>
          <label className="ui-field min-w-0">Student account UUID<input className={input} name="studentId" required /></label>
          <label className="flex items-start gap-3"><input className="mt-1 h-4 w-4 shrink-0" type="checkbox" name="verified" required /> I verified the university commitment.</label>
          <button className={button} disabled={busy}>Record approval for selected meal</button>
        </form>
      )}
      {data && (
        <>
          <p className="ui-feedback ui-feedback--info">Collection in Karachi: {data.windows.map(({ mealType, opensAt, closesAt }) => `${MEAL_LABELS[mealType]} ${opensAt}–${closesAt}`).join(" · ")}</p>
          <section className="min-w-0 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--color-brand)]">{role === "warden" ? "Reservation audit copies" : "Reservation tickets"}</h2>
            {!data.tickets.length && <p>No tickets for this date.</p>}
            <ul className="space-y-2">{data.tickets.map((item) => <li key={item.id} className="ui-panel min-w-0 space-y-3 break-words p-5">
              <p>{MEAL_LABELS[item.mealType]} · {item.status}</p>
              <p className="break-all text-xs text-[var(--color-muted)]">Ticket {item.id}</p>
              {item.studentId && <p className="break-all text-xs text-[var(--color-muted)]">Student {item.studentId}</p>}
              {item.items.map(({ name, portionCount }, index) => <p key={index}>{name} · {portionCount} portion(s)</p>)}
            </li>)}</ul>
          </section>
          <section className="min-w-0 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--color-brand)]">Collection notices</h2>
            {!data.notices.length && <p>No notices for this date.</p>}
            <ul className="space-y-2">{data.notices.map((notice) => <li key={notice.id} className="ui-panel min-w-0 space-y-3 break-words p-5">
              <p>{MEAL_LABELS[notice.mealType]} · {notice.explanation}</p>
              {notice.studentId && <p className="break-all text-xs text-[var(--color-muted)]">Student {notice.studentId}</p>}
              {notice.reservationId && <p className="break-all text-xs text-[var(--color-muted)]">Ticket {notice.reservationId}</p>}
            </li>)}</ul>
          </section>
        </>
      )}
    </main>
  );
}

export function MealCollectionSettings() {
  const [windows, setWindows] = useState<Window[]>([]);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const path = "/api/manager/meal-collection-windows";

  useEffect(() => {
    const controller = new AbortController();
    request<{ windows: Window[] }>(path, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setWindows(result.windows); })
      .catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>, mealType: Meal) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const { window } = await send<{ window: Window }>(path, {
        mealType, opensAt: fields.get("opensAt"), closesAt: fields.get("closesAt"),
      }, "PATCH");
      setWindows((current) => current.map((item) => item.mealType === mealType ? window : item));
      setFeedback(`${MEAL_LABELS[mealType]} collection hours saved.`);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:p-8">
      <h1 className="text-[var(--color-brand)]">Meal collection hours</h1>
      <p>Times are in Asia/Karachi. Changes apply to new notices, including for dates already on the menu.</p>
      {error && <p className="ui-feedback ui-feedback--error" role="alert">{error}</p>}
      {feedback && <p className="ui-feedback ui-feedback--success" role="status">{feedback}</p>}
      {!windows.length && !error && <p className="ui-feedback ui-feedback--info" role="status">Loading collection hours…</p>}
      {windows.map((window) => <form method="post" key={window.mealType} className="ui-panel grid items-end gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
        onSubmit={(event) => void save(event, window.mealType)}>
        <h2 className="text-lg font-semibold text-[var(--color-brand)] sm:col-span-3">{MEAL_LABELS[window.mealType]}</h2>
        <label className="ui-field min-w-0">Opens<input className={input} type="time" name="opensAt" defaultValue={window.opensAt} required disabled={busy} /></label>
        <label className="ui-field min-w-0">Closes<input className={input} type="time" name="closesAt" defaultValue={window.closesAt} required disabled={busy} /></label>
        <button className={button} disabled={busy}>Save {MEAL_LABELS[window.mealType].toLowerCase()} hours</button>
      </form>)}
    </main>
  );
}
