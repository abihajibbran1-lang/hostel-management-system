"use client";

import { fetchWithTimeout as fetch, apiFailureState, SESSION_EXPIRED_MESSAGE } from "../../shared/api/client-fetch.ts";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import {
  karachiDateTimeToUtc,
  utcToKarachiDateTime,
} from "../../business/modules/schedules/personal-schedule-time.ts";
import {
  PersonalScheduleView,
  type PersonalScheduleViewItem,
  type PersonalScheduleViewState,
} from "./personal-schedule-view.ts";

type ScheduleResponse = {
  data?: { schedule?: PersonalScheduleViewItem; schedules?: PersonalScheduleViewItem[] };
  error?: { code?: string };
};

type ScheduleForm = {
  title: string;
  description: string;
  startAt: string;
  endAt: string;
};

const emptyForm: ScheduleForm = { title: "", description: "", startAt: "", endAt: "" };

function getKarachiToday() {
  return utcToKarachiDateTime(new Date()).slice(0, 10);
}

function getErrorState(body: ScheduleResponse): PersonalScheduleViewState {
  return apiFailureState(body.error?.code);
}

export function PersonalSchedule() {
  const [selectedDate, setSelectedDate] = useState(getKarachiToday);
  const [schedules, setSchedules] = useState<PersonalScheduleViewItem[]>([]);
  const [state, setState] = useState<PersonalScheduleViewState>("loading");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ScheduleForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const scheduleRequest = useRef(0);

  const loadSchedules = useCallback(async (date: string) => {
    const request = ++scheduleRequest.current;
    setState("loading");

    try {
      const response = await fetch(`/api/schedules?date=${encodeURIComponent(date)}`);
      const body = (await response.json()) as ScheduleResponse;
      if (request !== scheduleRequest.current) return;

      if (!response.ok || !body.data?.schedules) {
        setState(getErrorState(body));
        return;
      }

      setSchedules(body.data.schedules);
      setState("ready");
    } catch {
      if (request === scheduleRequest.current) setState("network-error");
    }
  }, []);

  useEffect(() => {
    void loadSchedules(selectedDate);
    return () => { scheduleRequest.current += 1; };
  }, [loadSchedules, selectedDate]);

  function beginEdit(schedule: PersonalScheduleViewItem) {
    setEditingId(schedule.id);
    setForm({
      title: schedule.title,
      description: schedule.description ?? "",
      startAt: utcToKarachiDateTime(schedule.startAt),
      endAt: utcToKarachiDateTime(schedule.endAt),
    });
    setFormError(null);
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError(null);
  }

  async function saveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const startAt = karachiDateTimeToUtc(form.startAt);
    const endAt = karachiDateTimeToUtc(form.endAt);
    if (!startAt || !endAt || endAt <= startAt) {
      setFormError("Enter valid times, with the end later than the start.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(
        editingId ? `/api/schedules/${editingId}` : "/api/schedules",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: form.title,
            description: form.description.trim() || null,
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString(),
          }),
        },
      );
      const body = (await response.json()) as ScheduleResponse;

      if (!response.ok || !body.data?.schedule) {
        setFormError(
          body.error?.code === "AUTHENTICATION_FAILED" ? SESSION_EXPIRED_MESSAGE : body.error?.code === "VALIDATION_ERROR"
            ? "Check the activity details and time range."
            : "Your activity could not be saved. Please try again.",
        );
        return;
      }

      const activityDate = utcToKarachiDateTime(body.data.schedule.startAt).slice(0, 10);
      setSelectedDate(activityDate);
      resetForm();
      await loadSchedules(activityDate);
    } catch {
      setFormError("Your activity could not be saved. Please check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-6 sm:p-8" aria-labelledby="schedule-heading">
      <header className="mb-6">
        <h1 id="schedule-heading" className="text-[var(--color-brand)]">My Schedule</h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">Your activities are private to your account.</p>
      </header>

      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
      <label className="ui-field max-w-xs" htmlFor="schedule-date">
        Day
        <input
          id="schedule-date"
          className="ui-input"
          type="date"
          value={selectedDate}
          onChange={(event) => setSelectedDate(event.currentTarget.value)}
        />
      </label>

      <div className="mt-4">
        <PersonalScheduleView
          schedules={schedules}
          state={state}
          onEdit={beginEdit}
          onRetry={() => void loadSchedules(selectedDate)}
        />
      </div>
      </div>

      <form className="ui-panel grid min-w-0 gap-5 p-5" onSubmit={saveSchedule}>
        <h2 className="text-lg font-semibold text-[var(--color-brand)]">{editingId ? "Edit activity" : "Add an activity"}</h2>
        <label className="ui-field" htmlFor="schedule-title">
          Activity
          <input
            id="schedule-title"
            className="ui-input"
            value={form.title}
            onChange={(event) => {
              const title = event.currentTarget.value;
              setForm((current) => ({ ...current, title }));
            }}
            required
          />
        </label>
        <label className="ui-field" htmlFor="schedule-description">
          <span>Description <span className="font-normal text-[var(--color-muted)]">(optional)</span></span>
          <textarea
            id="schedule-description"
            className="ui-textarea min-h-24"
            value={form.description}
            onChange={(event) => {
              const description = event.currentTarget.value;
              setForm((current) => ({ ...current, description }));
            }}
          />
        </label>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <label className="ui-field min-w-0" htmlFor="schedule-start">
            Starts (Karachi time)
            <input
              id="schedule-start"
              className="ui-input"
              type="datetime-local"
              value={form.startAt}
              onChange={(event) => {
                const startAt = event.currentTarget.value;
                setForm((current) => ({ ...current, startAt }));
              }}
              required
            />
          </label>
          <label className="ui-field min-w-0" htmlFor="schedule-end">
            Ends (Karachi time)
            <input
              id="schedule-end"
              className="ui-input"
              type="datetime-local"
              value={form.endAt}
              onChange={(event) => {
                const endAt = event.currentTarget.value;
                setForm((current) => ({ ...current, endAt }));
              }}
              required
            />
          </label>
        </div>
        {formError ? <p role="alert" className="ui-feedback ui-feedback--error">{formError}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button
            className="ui-button ui-button--primary"
            type="submit"
            disabled={saving}
          >
            {saving ? "Saving…" : editingId ? "Save changes" : "Add activity"}
          </button>
          {editingId ? (
            <button className="ui-button" type="button" onClick={resetForm}>
              Cancel edit
            </button>
          ) : null}
        </div>
      </form>
      </div>
    </section>
  );
}
