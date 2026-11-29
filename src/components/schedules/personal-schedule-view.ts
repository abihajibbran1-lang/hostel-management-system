import { createElement, type ReactNode } from "react";
import { SessionExpiredMessage } from "../auth/session-expired-message.ts";

import { formatKarachiDateTime } from "../../business/modules/schedules/personal-schedule-time.ts";

export type PersonalScheduleViewItem = {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
};

export type PersonalScheduleViewState =
  | "loading"
  | "ready"
  | "validation-error"
  | "authentication-error"
  | "network-error";

type PersonalScheduleViewProps = {
  schedules: PersonalScheduleViewItem[];
  state: PersonalScheduleViewState;
  onEdit: (schedule: PersonalScheduleViewItem) => void;
  onRetry: () => void;
};

function renderStatus(
  state: PersonalScheduleViewState,
  onRetry: () => void,
): ReactNode | undefined {
  if (state === "authentication-error") return createElement(SessionExpiredMessage);
  if (state === "loading") {
    return createElement("p", { role: "status", className: "ui-feedback ui-feedback--info" }, "Loading your schedule…");
  }

  if (state === "validation-error") {
    return createElement("p", { role: "alert", className: "ui-feedback ui-feedback--error" }, "The schedule request is invalid.");
  }

  if (state === "network-error") {
    return createElement("div", { role: "alert", className: "ui-feedback ui-feedback--error space-y-3" }, [
      createElement("p", { key: "message" }, "Your schedule could not be loaded."),
      createElement("button", { type: "button", onClick: onRetry, key: "retry", className: "ui-button" }, "Try again"),
    ]);
  }
}

export function PersonalScheduleView({
  schedules,
  state,
  onEdit,
  onRetry,
}: PersonalScheduleViewProps) {
  const status = renderStatus(state, onRetry);

  if (status) {
    return createElement("div", { "aria-live": "polite" }, status);
  }

  if (schedules.length === 0) {
    return createElement("p", { className: "ui-panel py-8 text-sm text-[var(--color-muted)]" }, "No activities are scheduled for this day.");
  }

  return createElement(
    "ol",
    { className: "mt-4 divide-y divide-[var(--color-border)] overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]", "aria-label": "Your activities" },
    schedules.map((schedule) =>
      createElement("li", { key: schedule.id, className: "p-4 sm:p-5" }, [
        createElement("div", { key: "content", className: "flex flex-wrap items-start justify-between gap-3" }, [
          createElement("div", { key: "details", className: "min-w-0 flex-1 break-words" }, [
            createElement("h2", { key: "title", className: "text-base font-semibold text-[var(--color-brand)]" }, schedule.title),
            schedule.description
              ? createElement("p", { key: "description", className: "mt-2 whitespace-pre-wrap text-sm text-[var(--color-muted)]" }, schedule.description)
              : null,
            createElement(
              "p",
              { key: "time", className: "mt-3 text-xs tabular-nums text-[var(--color-muted)]" },
              `${formatKarachiDateTime(schedule.startAt)} – ${formatKarachiDateTime(schedule.endAt)}`,
            ),
          ]),
          createElement(
            "button",
            {
              type: "button",
              key: "edit",
              className: "ui-button shrink-0",
              onClick: () => onEdit(schedule),
            },
            "Edit",
          ),
        ]),
      ]),
    ),
  );
}
