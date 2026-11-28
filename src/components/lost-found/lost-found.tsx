"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ClaimForm } from "./claim-form";
import { ClaimList } from "./claim-list";
import { request } from "./lost-found-request";

type Item = {
  id: string;
  itemType: "LOST" | "FOUND";
  title: string;
  description: string;
  location: string;
  eventDate: string;
  status: "OPEN" | "CLAIMED" | "RETURNED";
};
type Detail = Item & { images: { id: string }[]; canClaim?: boolean };
type Results = { items: Item[]; nextCursor: string | null };

const api = "/api/lost-found/items";
const field = "block rounded border border-slate-400 p-2";
const button = "rounded border border-slate-400 bg-white px-3 py-2 disabled:opacity-50";

function ReportForm({ today, onCreated }: { today: string; onCreated: (item: Detail) => void }) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    const photos = body.getAll("photos").filter((photo) => photo instanceof File && photo.name);
    body.delete("photos");
    for (const photo of photos) body.append("photos", photo);
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const { item } = await request<{ item: Detail }>(api, { method: "POST", body });
      setMessage("Report submitted.");
      form.reset();
      onCreated(item);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-3 rounded border border-slate-200 p-4">
      <h2 className="text-lg font-semibold">Report an item</h2>
      <p>Check your details before submitting. Leave contact information out of the report and photos.</p>
      <form className="space-y-3" onSubmit={(event) => void submit(event)}>
        <div className="flex flex-wrap gap-3">
          <label>Report type<select className={field} name="itemType"><option value="LOST">Lost</option><option value="FOUND">Found</option></select></label>
          <label>Item name<input className={field} name="title" required maxLength={120} /></label>
          <label>Location<input className={field} name="location" required maxLength={120} /></label>
          <label>Event date<input className={field} name="eventDate" type="date" required max={today} /></label>
        </div>
        <label className="block">Description<textarea className={`${field} w-full`} name="description" required rows={3} maxLength={2000} /></label>
        <label className="block">Photos (optional)
          <input className={`${field} w-full`} type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple aria-describedby="photo-limits" />
        </label>
        <p id="photo-limits" className="text-sm text-slate-600">Up to three JPEG, PNG, or WebP files, 5 MB each.</p>
        <button className={button} disabled={saving}>{saving ? "Submitting…" : "Submit report"}</button>
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  );
}

function ReportPhoto({ itemId, id, index }: { itemId: string; id: string; index: number }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadPhoto() {
    setLoading(true);
    setError("");
    try {
      setUrl((await request<{ url: string }>(`${api}/${itemId}/images/${id}`)).url);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button type="button" className={button} disabled={loading} onClick={() => void loadPhoto()}>
        {loading ? "Loading photo…" : url ? `Reload photo ${index}` : `View photo ${index}`}
      </button>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element -- Private signed URLs must load directly in the student's browser.
        <img className="mt-2 max-h-64 rounded" src={url} alt={`Report photo ${index}`} referrerPolicy="no-referrer" />
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function ReportSummary({ item }: { item: Item }) {
  return (
    <>
      <p className="capitalize">{item.itemType.toLowerCase()} · {item.status.toLowerCase()}</p>
      <p>{item.location} · <time dateTime={item.eventDate.slice(0, 10)}>{item.eventDate.slice(0, 10)}</time></p>
      <p className="whitespace-pre-wrap break-words">{item.description}</p>
    </>
  );
}

export function LostFound({ today }: { today: string }) {
  const [search, setSearch] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [reload, setReload] = useState(0);
  const [searchError, setSearchError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [detailError, setDetailError] = useState("");
  const [claimRevision, setClaimRevision] = useState(0);
  const [claimNotice, setClaimNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams(search);
    if (cursor) query.set("cursor", cursor);
    setResults(null);
    setSearchError("");
    request<Results>(`${api}?${query}`, { signal: controller.signal })
      .then((value) => { if (!controller.signal.aborted) setResults(value); })
      .catch((cause: Error) => { if (!controller.signal.aborted) setSearchError(cause.message); });
    return () => controller.abort();
  }, [search, cursor, reload]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    request<{ item: Detail }>(`${api}/${selected}`, { signal: controller.signal })
      .then(({ item }) => { if (!controller.signal.aborted) setDetail(item); })
      .catch((cause: Error) => { if (!controller.signal.aborted) setDetailError(cause.message); });
    return () => controller.abort();
  }, [selected, claimRevision]);

  function showDetails(id: string) {
    if (selected === id) return;
    setDetail(null);
    setDetailError("");
    setClaimNotice("");
    setSelected(id);
  }

  function runSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) query.set(key, value.trim());
    }
    setCursor(null);
    setSearch(query.toString());
    setReload((value) => value + 1);
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Lost &amp; Found</h1>
      <ReportForm today={today} onCreated={(item) => {
        showDetails(item.id);
        setCursor(null);
        setReload((value) => value + 1);
      }} />
      {selected && (
        <section aria-label="Report details" className="space-y-2 rounded border border-slate-200 p-4">
          <button type="button" className={button} onClick={() => setSelected(null)}>Close details</button>
          {!detail && !detailError && <p role="status">Loading report…</p>}
          {detailError && <p role="alert">{detailError}</p>}
          {detail && (
            <>
              <h2 className="text-lg font-semibold">{detail.title}</h2>
              <ReportSummary item={detail} />
              {claimNotice && <p role="status">{claimNotice}</p>}
              {detail.canClaim && !claimNotice && <ClaimForm key={detail.id} itemId={detail.id} onSubmitted={() => {
                setClaimNotice("Claim submitted.");
                setClaimRevision((current) => current + 1);
              }} />}
              {detail.images.map(({ id }, index) => <ReportPhoto key={id} itemId={detail.id} id={id} index={index + 1} />)}
            </>
          )}
        </section>
      )}
      <ClaimList revision={claimRevision} />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Search reports</h2>
        <form className="flex flex-wrap items-end gap-3" onSubmit={runSearch}>
          <label>Search text<input className={field} name="search" maxLength={120} /></label>
          <label>Filter by type<select className={field} name="itemType"><option value="">All types</option><option value="LOST">Lost</option><option value="FOUND">Found</option></select></label>
          <label>Filter by location<input className={field} name="location" maxLength={120} /></label>
          <label>Filter by date<input className={field} name="eventDate" type="date" max={today} /></label>
          <button className={button}>Search</button>
        </form>
        {searchError && <p role="alert">{searchError}</p>}
        {!results && !searchError && <p role="status">Loading reports…</p>}
        {results?.items.length === 0 && <p>No matching reports.</p>}
        <ul className="space-y-2">
          {results?.items.map((item) => (
            <li key={item.id} className="space-y-2 rounded border border-slate-200 p-4">
              <h3 className="font-semibold">{item.title}</h3>
              <ReportSummary item={item} />
              <button type="button" className={button} onClick={() => showDetails(item.id)}>View details</button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          {cursor && <button type="button" className={button} onClick={() => setCursor(null)}>First page</button>}
          {results?.nextCursor && <button type="button" className={button} onClick={() => setCursor(results.nextCursor)}>Next page</button>}
        </div>
      </section>
    </main>
  );
}
