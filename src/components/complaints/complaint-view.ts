import { createElement, type ReactNode } from "react";
import { SessionExpiredMessage } from "../auth/session-expired-message.ts";

export type ComplaintViewItem = {
  id: string;
  category: string;
  roomNumber: string;
  description: string;
  urgencyFlag: boolean;
  status: string;
  outcome: string | null;
  submittedAt: string;
  originalComplaintId?: string;
  canEscalate?: boolean;
};

export type ComplaintTrackingState =
  | "loading"
  | "ready"
  | "validation-error"
  | "authentication-error"
  | "network-error";

type ComplaintTrackingViewProps = {
  complaints: ComplaintViewItem[];
  state: ComplaintTrackingState;
  canLoadMore: boolean;
  confirmation: string | null;
  onLoadMore: () => void;
  renderActions?: (complaint: ComplaintViewItem) => ReactNode;
};

function renderStatus(state: ComplaintTrackingState): ReactNode | undefined {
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

export function ComplaintTrackingView({
  complaints,
  state,
  canLoadMore,
  confirmation,
  onLoadMore,
  renderActions,
}: ComplaintTrackingViewProps) {
  const heading = createElement(
    "h2",
    { id: "complaints-heading", key: "heading", className: "text-xl font-semibold text-[var(--color-brand)]" },
    "My Complaints",
  );
  const status = renderStatus(state);

  if (status) {
    return createElement("section", { "aria-labelledby": "complaints-heading", className: "min-w-0 space-y-5" }, [
      heading,
      createElement("div", { key: "status" }, status),
    ]);
  }

  const confirmationNode = confirmation
    ? createElement("p", { role: "status", key: "confirmation", className: "ui-feedback ui-feedback--success break-words" }, confirmation)
    : null;

  if (complaints.length === 0) {
    return createElement("section", { "aria-labelledby": "complaints-heading", className: "min-w-0 space-y-5" }, [
      heading,
      confirmationNode,
      createElement("p", { key: "empty", className: "ui-panel py-8 text-sm text-[var(--color-muted)]" }, "You have no complaints."),
    ]);
  }

  return createElement("section", { "aria-labelledby": "complaints-heading", className: "min-w-0 space-y-5" }, [
    heading,
    confirmationNode,
    createElement(
      "ul",
      { key: "list", className: "space-y-4" },
      complaints.map((complaint) =>
        createElement("li", { key: complaint.id, className: "ui-panel min-w-0 space-y-3 p-5" }, [
          createElement("h3", { key: "category", className: "text-base font-semibold text-[var(--color-brand)]" }, `${complaint.category} complaint`),
          createElement("p", { key: "status", className: complaint.status === "Resolved" ? "ui-status ui-status--success" : complaint.status === "Escalated" ? "ui-status ui-status--warning" : "ui-status ui-status--info" }, `Status: ${complaint.status}`),
          createElement(
            "p",
            { key: "reference", className: "break-all text-xs text-[var(--color-muted)]" },
            `Tracking reference: ${complaint.id}`,
          ),
          createElement("p", { key: "room", className: "break-words text-sm" }, `Room: ${complaint.roomNumber}`),
          createElement("p", { key: "description", className: "whitespace-pre-wrap break-words text-sm" }, complaint.description),
          complaint.originalComplaintId
            ? createElement("p", { key: "original", className: "break-all text-xs text-[var(--color-muted)]" }, `Original complaint: ${complaint.originalComplaintId}`)
            : null,
          complaint.urgencyFlag
            ? createElement("p", { key: "urgency", className: "text-sm font-medium text-[var(--color-warning-text)]" }, "Marked urgent")
            : null,
          complaint.outcome
            ? createElement("p", { key: "outcome", className: "ui-feedback ui-feedback--success whitespace-pre-wrap break-words" }, `Outcome: ${complaint.outcome}`)
            : null,
          createElement(
            "time",
            { dateTime: complaint.submittedAt, key: "submitted", className: "block text-xs tabular-nums text-[var(--color-muted)]" },
            new Date(complaint.submittedAt).toLocaleString(),
          ),
          createElement("div", { key: "actions", className: "border-t border-[var(--color-border)] pt-3" }, renderActions?.(complaint)),
        ]),
      ),
    ),
    canLoadMore
      ? createElement(
          "button",
          { type: "button", key: "load-more", onClick: onLoadMore, className: "ui-button" },
          "Load more",
        )
      : null,
  ]);
}
