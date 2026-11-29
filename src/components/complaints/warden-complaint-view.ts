import { createElement, type ReactNode } from "react";
import { SessionExpiredMessage } from "../auth/session-expired-message.ts";

import type { ComplaintViewItem } from "./complaint-view.ts";

export type WardenViewState = "idle" | "loading" | "ready" | "validation-error" | "authentication-error" | "network-error";

export type WardenComplaintViewProps = {
  complaints: ComplaintViewItem[];
  state: WardenViewState;
  canLoadMore: boolean;
  statusFilter: string;
  urgencyFilter: string;
  onStatusFilterChange: (value: string) => void;
  onUrgencyFilterChange: (value: string) => void;
  onSelect: (id: string) => void;
  onLoadMore: () => void;
  selected: ComplaintViewItem | null;
  detailState: WardenViewState;
  outcomeDraft: string;
  reasonDraft: string;
  urgencyTarget: boolean;
  actionMessage: string | null;
  actionError: string | null;
  busy: boolean;
  onOutcomeChange: (value: string) => void;
  onReasonChange: (value: string) => void;
  onUrgencyTargetChange: (value: boolean) => void;
  onStart: () => void;
  onResolve: () => void;
  onCorrectUrgency: () => void;
};

const statuses = ["Pending", "In Progress", "Resolved", "Escalated"];

function renderStatus(state: WardenViewState): ReactNode | undefined {
  if (state === "authentication-error") return createElement(SessionExpiredMessage);
  if (state === "loading") {
    return createElement("p", { role: "status", className: "ui-feedback ui-feedback--info" }, "Loading complaints…");
  }
  if (state === "validation-error") {
    return createElement("p", { role: "alert", className: "ui-feedback ui-feedback--error" }, "The complaint request is invalid.");
  }
  if (state === "network-error") {
    return createElement("p", { role: "alert", className: "ui-feedback ui-feedback--error" }, "Complaints could not be loaded. Please try again.");
  }
  return undefined;
}

function renderDetailState(state: WardenViewState): ReactNode | undefined {
  if (state === "authentication-error") return createElement(SessionExpiredMessage);
  if (state === "loading") {
    return createElement("p", { role: "status", className: "ui-feedback ui-feedback--info" }, "Loading complaint detail…");
  }
  if (state === "validation-error") {
    return createElement("p", { role: "alert", className: "ui-feedback ui-feedback--error" }, "The complaint detail request is invalid.");
  }
  if (state === "network-error") {
    return createElement("p", { role: "alert", className: "ui-feedback ui-feedback--error" }, "Complaint detail could not be loaded. Please try again.");
  }
  return undefined;
}

function selectOption(value: string, label: string) {
  return createElement("option", { key: value, value }, label);
}

export function WardenComplaintView({
  complaints,
  state,
  canLoadMore,
  statusFilter,
  urgencyFilter,
  onStatusFilterChange,
  onUrgencyFilterChange,
  onSelect,
  onLoadMore,
  selected,
  detailState,
  outcomeDraft,
  reasonDraft,
  urgencyTarget,
  actionMessage,
  actionError,
  busy,
  onOutcomeChange,
  onReasonChange,
  onUrgencyTargetChange,
  onStart,
  onResolve,
  onCorrectUrgency,
}: WardenComplaintViewProps) {
  const status = renderStatus(state);

  const filters = createElement("div", { key: "filters", className: "ui-panel grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]" }, [
    createElement("label", { key: "status-label", htmlFor: "warden-status-filter" }, "Status"),
    createElement(
      "select",
      {
        id: "warden-status-filter",
        className: "ui-select",
        key: "status-select",
        value: statusFilter,
        onChange: (event: { target: { value: string } }) => onStatusFilterChange(event.target.value),
      },
      [
        selectOption("", "All statuses"),
        ...statuses.map((item) => selectOption(item, item)),
      ],
    ),
    createElement("label", { key: "urgency-label", htmlFor: "warden-urgency-filter" }, "Urgency"),
    createElement(
      "select",
      {
        id: "warden-urgency-filter",
        className: "ui-select",
        key: "urgency-select",
        value: urgencyFilter,
        onChange: (event: { target: { value: string } }) => onUrgencyFilterChange(event.target.value),
      },
      [
        selectOption("", "All urgency values"),
        selectOption("true", "Urgent"),
        selectOption("false", "Not urgent"),
      ],
    ),
  ]);

  const list = status
    ? createElement("div", { key: "status" }, status)
    : complaints.length === 0
      ? createElement("p", { key: "empty", className: "ui-panel py-8 text-sm text-[var(--color-muted)]" }, "No complaints match these filters.")
      : createElement(
          "ul",
          { key: "list", className: "space-y-3" },
          complaints.map((complaint) =>
            createElement("li", { key: complaint.id, className: "ui-panel min-w-0 space-y-3 break-words p-5" }, [
              createElement("h3", { key: "category", className: "text-base font-semibold text-[var(--color-brand)]" }, `${complaint.category} complaint`),
              createElement("p", { key: "status", className: complaint.status === "Resolved" ? "ui-status ui-status--success" : complaint.status === "Escalated" ? "ui-status ui-status--warning" : "ui-status ui-status--info" }, `Status: ${complaint.status}`),
              createElement("p", { key: "room", className: "text-sm" }, `Room: ${complaint.roomNumber}`),
              complaint.urgencyFlag
                ? createElement("p", { key: "urgency", className: "text-sm font-medium text-[var(--color-warning-text)]" }, "Urgent")
                : null,
              createElement(
                "button",
                { type: "button", key: "select", onClick: () => onSelect(complaint.id), className: "ui-button" },
                "View details",
              ),
            ]),
          ),
        );

  const detailStatus = renderDetailState(detailState);
  let detail: ReactNode;

  if (detailStatus) {
    detail = createElement("div", { key: "detail-status" }, detailStatus);
  } else if (!selected) {
    detail = createElement("p", { key: "detail-empty", className: "py-4 text-sm text-[var(--color-muted)]" }, "Select a complaint to view details.");
  } else {
    const canStart = selected.status === "Pending";
    const canResolve = selected.status === "In Progress";
    const canCorrectUrgency = canStart || canResolve;

    detail = createElement("div", { key: "detail", className: "min-w-0 space-y-4 break-words" }, [
      createElement("h2", { key: "heading", className: "text-xl font-semibold text-[var(--color-brand)]" }, `${selected.category} complaint`),
      createElement("p", { key: "reference", className: "break-all text-xs text-[var(--color-muted)]" }, `Tracking reference: ${selected.id}`),
      createElement("p", { key: "status", className: selected.status === "Resolved" ? "ui-status ui-status--success" : selected.status === "Escalated" ? "ui-status ui-status--warning" : "ui-status ui-status--info" }, `Status: ${selected.status}`),
      createElement("p", { key: "room", className: "text-sm" }, `Room: ${selected.roomNumber}`),
      createElement("p", { key: "description", className: "whitespace-pre-wrap text-sm" }, selected.description),
      createElement(
        "p",
        { key: "urgency", className: "text-sm font-medium" },
        `Urgency: ${selected.urgencyFlag ? "Urgent" : "Not urgent"}`,
      ),
      selected.outcome
        ? createElement("p", { key: "outcome", className: "ui-feedback ui-feedback--success whitespace-pre-wrap" }, `Outcome: ${selected.outcome}`)
        : null,
      createElement(
        "time",
        { dateTime: selected.submittedAt, key: "submitted", className: "block text-xs tabular-nums text-[var(--color-muted)]" },
        new Date(selected.submittedAt).toLocaleString(),
      ),
      actionMessage ? createElement("p", { role: "status", key: "action-message", className: "ui-feedback ui-feedback--success" }, actionMessage) : null,
      actionError ? createElement("p", { role: "alert", key: "action-error", className: "ui-feedback ui-feedback--error" }, actionError) : null,
      canStart
        ? createElement(
            "button",
            { type: "button", key: "start", disabled: busy, onClick: onStart, className: "ui-button ui-button--primary" },
            "Start complaint",
          )
        : null,
      canResolve
        ? createElement("div", { key: "resolve", className: "grid gap-3 border-t border-[var(--color-border)] pt-4" }, [
            createElement("label", { key: "label", htmlFor: "warden-outcome" }, "Resolution outcome"),
            createElement("textarea", {
              id: "warden-outcome",
              className: "ui-textarea min-h-24",
              key: "input",
              value: outcomeDraft,
              onChange: (event: { target: { value: string } }) => onOutcomeChange(event.target.value),
            }),
            createElement(
              "button",
              { type: "button", key: "button", disabled: busy, onClick: onResolve, className: "ui-button ui-button--primary justify-self-start" },
              "Resolve complaint",
            ),
          ])
        : null,
      canCorrectUrgency
        ? createElement("div", { key: "urgency-correction", className: "grid gap-3 border-t border-[var(--color-border)] pt-4" }, [
            createElement("label", { key: "label", htmlFor: "warden-urgency-target" }, "Corrected urgency"),
            createElement(
              "select",
              {
                id: "warden-urgency-target",
                className: "ui-select",
                key: "select",
                value: urgencyTarget ? "true" : "false",
                onChange: (event: { target: { value: string } }) =>
                  onUrgencyTargetChange(event.target.value === "true"),
              },
              [selectOption("true", "Urgent"), selectOption("false", "Not urgent")],
            ),
            createElement("label", { key: "reason-label", htmlFor: "warden-urgency-reason" }, "Reason"),
            createElement("textarea", {
              id: "warden-urgency-reason",
              className: "ui-textarea min-h-24",
              key: "reason",
              value: reasonDraft,
              onChange: (event: { target: { value: string } }) => onReasonChange(event.target.value),
            }),
            createElement(
              "button",
              { type: "button", key: "button", disabled: busy, onClick: onCorrectUrgency, className: "ui-button justify-self-start" },
              "Correct urgency",
            ),
          ])
        : null,
    ]);
  }

  return createElement("section", { "aria-labelledby": "warden-complaints-heading", className: "space-y-6" }, [
    createElement("h1", { id: "warden-complaints-heading", key: "heading", className: "text-[var(--color-brand)]" }, "Warden Complaints"),
    filters,
    createElement("div", { key: "workspace", className: "grid items-start gap-6 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]" }, [
    createElement("div", { key: "queue", className: "min-w-0 space-y-4" }, [list,
    canLoadMore && !status
      ? createElement(
          "button",
          { type: "button", key: "load-more", onClick: onLoadMore, className: "ui-button" },
          "Load more",
        )
      : null]),
    createElement("aside", { key: "selected-detail", "aria-label": "Complaint details", className: "ui-panel min-w-0 p-5 sm:p-6" }, detail),
    ]),
  ]);
}
