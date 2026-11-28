"use client";

import { useEffect, useState } from "react";
import { formatKarachiDateTime } from "../../business/modules/schedules/personal-schedule-time.ts";

type Machine = { id: string; name: string; location: string };
type Slot = { id: string; startAt: string; endAt: string; status: "AVAILABLE" | "BOOKED" | "UNAVAILABLE" };
type Booking = { id: string; machine: Machine; startAt: string; endAt: string; status: string; canCancel: boolean };
type Machines = { machines: Machine[]; today: string; through: string };
const button = "rounded border border-slate-400 bg-white px-3 py-2 disabled:opacity-50";
const input = "block rounded border border-slate-400 bg-white p-2";

async function read<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...options });
  const payload = await response.json() as { data: T; error?: { message?: string; details?: { message: string }[] } };
  if (!response.ok) throw new Error(payload.error?.details?.[0]?.message ?? payload.error?.message ?? "Laundry request failed.");
  return payload.data;
}

export function LaundryReservations() {
  const [settings, setSettings] = useState<Machines | null>(null);
  const [machineId, setMachineId] = useState("");
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [history, setHistory] = useState<Booking[] | null>(null);
  const [error, setError] = useState("");
  const [slotError, setSlotError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    read<Machines>("/api/laundry/machines", { signal: controller.signal }).then((value) => {
      if (controller.signal.aborted) return;
      setSettings(value);
      setMachineId((current) => value.machines.some(({ id }) => id === current) ? current : value.machines[0]?.id ?? "");
      setDate((current) => current >= value.today && current <= value.through ? current : value.today);
    }).catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); });
    read<{ reservations: Booking[] }>("/api/laundry/reservations/mine", { signal: controller.signal })
      .then(({ reservations }) => { if (!controller.signal.aborted) { setHistory(reservations); setHistoryError(""); } })
      .catch((cause: Error) => { if (!controller.signal.aborted) setHistoryError(cause.message); });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    if (!date || !machineId) return;
    const controller = new AbortController();
    setSlots(null);
    setSlotError("");
    const query = new URLSearchParams({ date, machineId });
    read<{ slots: Slot[] }>(`/api/laundry/slots?${query}`, { signal: controller.signal })
      .then((value) => { if (!controller.signal.aborted) setSlots(value.slots); })
      .catch((cause: Error) => { if (!controller.signal.aborted) setSlotError(cause.message); });
    return () => controller.abort();
  }, [date, machineId, refresh]);

  async function act(id: string, cancel: boolean) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await read(cancel ? `/api/laundry/reservations/${id}/cancel` : "/api/laundry/reservations", {
        method: "POST", ...(cancel ? {} : {
          headers: { "content-type": "application/json" }, body: JSON.stringify({ slotId: id }),
        }),
      });
      setNotice(cancel ? "Reservation cancelled." : "Laundry reservation confirmed.");
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setRefresh((value) => value + 1);
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-6">
      <h1 className="text-2xl font-semibold">Laundry reservations</h1>
      <p>Hourly slots run from 8 a.m. to 8 p.m. Karachi time. Book up to six days ahead.</p>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {!settings && !error && <p role="status">Loading machines…</p>}
      {settings && !settings.machines.length && <p>No active laundry machines.</p>}
      {settings && settings.machines.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <label>Machine<select className={input} value={machineId} onChange={(event) => {
              setSlots(null); setMachineId(event.currentTarget.value);
            }} disabled={busy}>
              {settings.machines.map(({ id, name, location }) => <option key={id} value={id}>{name} · {location}</option>)}
            </select></label>
            <label>Date<input className={input} type="date" value={date} min={settings.today} max={settings.through} disabled={busy}
              onChange={(event) => { setSlots(null); setDate(event.currentTarget.value); }} /></label>
          </div>
          {slotError && <p role="alert">{slotError}</p>}
          {date && !slots && !slotError && <p role="status">Loading slots…</p>}
          {!date && <p>Choose a date to view slots.</p>}
          <ul className="grid gap-2 sm:grid-cols-3">
            {slots?.map((slot) => <li key={slot.id} className="space-y-2 rounded border bg-white p-3">
              <p>{formatKarachiDateTime(slot.startAt)}</p>
              <p>{slot.status === "AVAILABLE" ? "Available" : slot.status === "BOOKED" ? "Booked" : "Unavailable"}</p>
              {slot.status === "AVAILABLE" && <button type="button" className={button} disabled={busy} onClick={() => void act(slot.id, false)}>Reserve slot</button>}
            </li>)}
          </ul>
        </section>
      )}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">My reservations</h2>
        <button type="button" className={button} disabled={busy} onClick={() => {
          setError(""); setRefresh((value) => value + 1);
        }}>Refresh availability</button>
        {historyError && <p role="alert">{historyError}</p>}
        {history?.length === 0 && <p>No laundry reservations yet.</p>}
        <ul className="space-y-2">{history?.map((item) => <li key={item.id} className="rounded border bg-white p-3">
          <p>{item.machine.name} · {item.machine.location}</p>
          <p>{formatKarachiDateTime(item.startAt)}</p>
          <p className="capitalize">{item.status.toLowerCase()}</p>
          {item.canCancel && <button type="button" className={button} disabled={busy} onClick={() => void act(item.id, true)}>Cancel reservation</button>}
        </li>)}</ul>
      </section>
    </main>
  );
}
