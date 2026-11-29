"use client";

import { fetchWithTimeout as fetch, SESSION_EXPIRED_MESSAGE } from "../../shared/api/client-fetch.ts";

import { useEffect, useState, type FormEvent } from "react";
import { MEAL_LABELS, MEAL_TYPES, menuDateSchema, menuDateString, menuWeekDates, menuWeekStart, toMenuDate } from "../../business/modules/meals/menu-contract.ts";

type MenuItem = { id: string; date: string; mealType: keyof typeof MEAL_LABELS; name: string; description: string | null };
type KitchenMenu = { id: string; weekStart: string; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; items: MenuItem[] };

function hostelToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts();
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const inputStyle = "ui-input";
const buttonStyle = "ui-button";

async function fetchMenu<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...options });
  const body = await response.json() as { data: T; error?: { message?: string; details?: { message: string }[] } };
  if (response.status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
  if (response.status === 403) throw new Error("Sign in with the account required for this page.");
  if (!response.ok) throw new Error(body.error?.details?.[0]?.message ?? body.error?.message ?? "Could not load or save this menu.");
  return body.data;
}

export function StudentMealMenu() {
  const [date, setDate] = useState(hostelToday);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setItems([]);
    setError("");
    if (!menuDateSchema.safeParse(date).success) {
      setLoading(false);
      setError("Choose a valid date.");
      return;
    }
    setLoading(true);
    fetchMenu<{ items: MenuItem[] }>(`/api/meals/menu?date=${encodeURIComponent(date)}`, { signal: controller.signal })
      .then(({ items }) => { if (!controller.signal.aborted) setItems(items); })
      .catch((error: Error) => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [date]);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:p-8">
      <h1 className="text-[var(--color-brand)]">Meal menu</h1>
      <label className="ui-field max-w-xs">Date
        <input className={inputStyle} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </label>
      {loading && <p className="ui-feedback ui-feedback--info" role="status">Loading menu…</p>}
      {error && <p className="ui-feedback ui-feedback--error" role="alert">{error}</p>}
      {!loading && !error && !items.length && <p>No published menu for this date.</p>}
      <ul className="grid gap-5 lg:grid-cols-3">
        {items.map((item) => <li key={item.id} className="ui-panel min-w-0 space-y-3 break-words p-5">
          <h2 className="text-lg font-semibold text-[var(--color-brand)]">{MEAL_LABELS[item.mealType]}</h2>
          <p>{item.name}</p>
          {item.description && <p className="text-sm text-[var(--color-muted)]">{item.description}</p>}
        </li>)}
      </ul>
    </main>
  );
}

export function KitchenWeeklyMenu() {
  const [week, setWeek] = useState(() => menuDateString(menuWeekStart(toMenuDate(hostelToday()))));
  const [menu, setMenu] = useState<KitchenMenu | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const [weekLoaded, setWeekLoaded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setMenu(null);
    setWeekLoaded(false);
    setError("");
    setNotice("");
    if (!menuDateSchema.safeParse(week).success) {
      setError("Choose a date within the week.");
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchMenu<{ menu: KitchenMenu | null }>(`/api/meals/menus?weekStart=${encodeURIComponent(week)}`, { signal: controller.signal })
      .then(({ menu }) => {
        if (!controller.signal.aborted) {
          setMenu(menu);
          setWeekLoaded(true);
        }
      })
      .catch((error: Error) => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [week]);

  const slots = menu ? menuWeekDates(menu.weekStart).flatMap((date) =>
    MEAL_TYPES.map((mealType) => ({
      date, mealType, key: `${date}:${mealType}`,
      saved: menu.items.find((item) => item.date === date && item.mealType === mealType),
    })),
  ) : [];

  async function createMenu() {
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const result = await fetchMenu<{ menu: KitchenMenu }>("/api/meals/menus", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ weekStart: week }),
      });
      setMenu(result.menu);
      setNotice("Draft created.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!menu) return;
    const publishing = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish";
    const fields = new FormData(event.currentTarget);
    let filled = 0;
    const entries = slots.flatMap(({ date, mealType, key, saved }) => {
      const name = String(fields.get(`${key}:name`) ?? "").trim();
      const description = String(fields.get(`${key}:description`) ?? "").trim() || null;
      if (name) filled++;
      return name !== (saved?.name ?? "") || description !== (saved?.description ?? null)
        ? [{ date, mealType, name, description }] : [];
    });
    setError("");
    setNotice("");
    if (publishing && filled !== slots.length) {
      setError("Enter breakfast, lunch and dinner for all seven days before publishing.");
      return;
    }
    if (!entries.length && !publishing) {
      setNotice("No menu changes to save.");
      return;
    }
    setSaving(true);
    try {
      const path = `/api/meals/menus/${menu.id}`;
      if (entries.length) {
        const saved = await fetchMenu<{ menu: KitchenMenu }>(path, {
          method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: entries }),
        });
        setMenu(saved.menu);
        setFormVersion((version) => version + 1);
      }
      if (publishing) {
        const { menu } = await fetchMenu<{ menu: KitchenMenu }>(`${path}/publish`, { method: "POST" });
        setMenu(menu);
        setFormVersion((version) => version + 1);
      }
      setNotice(publishing ? "Menu published." : "Menu saved.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:p-8">
      <h1 className="text-[var(--color-brand)]">Manage weekly menu</h1>
      <label className="ui-field max-w-sm">Choose a date in the menu week
        <input type="date" className={inputStyle} value={week} disabled={saving} onChange={(event) => {
          const date = event.target.value;
          setWeek(menuDateSchema.safeParse(date).success ? menuDateString(menuWeekStart(toMenuDate(date))) : date);
        }} />
      </label>
      {loading && <p className="ui-feedback ui-feedback--info" role="status">Loading menu…</p>}
      {error && <p className="ui-feedback ui-feedback--error" role="alert">{error}</p>}
      {notice && <p className="ui-feedback ui-feedback--success" role="status">{notice}</p>}
      {!loading && weekLoaded && !menu && <button type="button" className="ui-button ui-button--primary" disabled={saving} onClick={() => void createMenu()}>Create draft</button>}
      {menu && (
        <form method="post" key={`${menu.id}:${formVersion}`} onSubmit={save} className="space-y-4">
          <p className="ui-status capitalize">{menu.status.toLowerCase()}</p>
          <fieldset className="space-y-4" disabled={saving || menu.status === "ARCHIVED"}>
            {menuWeekDates(menu.weekStart).map((date) => (
              <section key={date} className="ui-panel min-w-0 space-y-4 p-5 sm:p-6">
                <h2 className="text-lg font-semibold text-[var(--color-brand)]">{date}</h2>
                <div className="grid gap-5 lg:grid-cols-3">
                  {slots.filter((slot) => slot.date === date).map(({ key, mealType, saved }) => (
                    <div key={key} className="space-y-2">
                      <label className="ui-field min-w-0">{MEAL_LABELS[mealType]}
                        <input className={`block w-full ${inputStyle}`} name={`${key}:name`} defaultValue={saved?.name} />
                      </label>
                      <label className="ui-field min-w-0">Description (optional)
                        <input className={`block w-full ${inputStyle}`} name={`${key}:description`} defaultValue={saved?.description ?? ""} />
                      </label>
                    </div>
                  ))}
                </div>
              </section>
            ))}
            <button type="submit" className={buttonStyle}>Save menu</button>{" "}
            {menu.status === "DRAFT" && <button type="submit" value="publish" className="ui-button ui-button--primary">Save and publish</button>}
          </fieldset>
        </form>
      )}
    </main>
  );
}
