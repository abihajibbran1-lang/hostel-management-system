import { createElement, type ReactNode } from "react";
import { SessionExpiredMessage } from "../auth/session-expired-message.ts";

export type InboxNotification = {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
};

export type NotificationInboxState = "loading" | "ready" | "validation-error" | "authentication-error" | "network-error";

type NotificationInboxViewProps = {
  notifications: InboxNotification[];
  state: NotificationInboxState;
  canLoadMore: boolean;
  onLoadMore: () => void;
  onMarkRead: (notificationId: string) => void;
};

function renderStatus(state: NotificationInboxState): ReactNode | undefined {
  if (state === "authentication-error") return createElement(SessionExpiredMessage);
  if (state === "loading") {
    return createElement("p", { role: "status", className: "ui-feedback ui-feedback--info" }, "Loading notifications…");
  }

  if (state === "validation-error") {
    return createElement("p", { role: "alert", className: "ui-feedback ui-feedback--error" }, "The notification request is invalid.");
  }

  if (state === "network-error") {
    return createElement("p", { role: "alert", className: "ui-feedback ui-feedback--error" }, "Notifications could not be loaded. Please try again.");
  }
}

export function NotificationInboxView({
  notifications,
  state,
  canLoadMore,
  onLoadMore,
  onMarkRead,
}: NotificationInboxViewProps) {
  const status = renderStatus(state);

  if (status) {
    return createElement("section", { "aria-labelledby": "notifications-heading", className: "space-y-6" }, [
      createElement("h1", { id: "notifications-heading", key: "heading", className: "text-[var(--color-brand)]" }, "Notifications"),
      createElement("div", { key: "status" }, status),
    ]);
  }

  if (notifications.length === 0) {
    return createElement("section", { "aria-labelledby": "notifications-heading", className: "space-y-6" }, [
      createElement("h1", { id: "notifications-heading", key: "heading", className: "text-[var(--color-brand)]" }, "Notifications"),
      createElement("p", { key: "empty", className: "ui-panel py-8 text-sm text-[var(--color-muted)]" }, "You have no notifications."),
    ]);
  }

  return createElement("section", { "aria-labelledby": "notifications-heading", className: "space-y-6" }, [
    createElement("h1", { id: "notifications-heading", key: "heading", className: "text-[var(--color-brand)]" }, "Notifications"),
    createElement(
      "ul",
      { key: "list", className: "divide-y divide-[var(--color-border)] overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]" },
      notifications.map((notification) =>
        createElement("li", { key: notification.id, className: notification.isRead ? "space-y-3 p-4 sm:p-6" : "space-y-3 border-l-2 border-l-[var(--color-primary)] bg-[var(--color-canvas)] p-4 sm:p-6" }, [
          createElement("h2", { key: "title", className: "break-words text-base font-semibold text-[var(--color-brand)]" }, notification.title),
          createElement("p", { key: "message", className: "whitespace-pre-wrap break-words text-sm" }, notification.message),
          createElement(
            "time",
            { dateTime: notification.createdAt, key: "timestamp", className: "block text-xs tabular-nums text-[var(--color-muted)]" },
            new Date(notification.createdAt).toLocaleString(),
          ),
          createElement(
            "p",
            { key: "read-state", className: notification.isRead ? "ui-status" : "ui-status ui-status--info" },
            notification.isRead ? "Read" : "Unread",
          ),
          !notification.isRead
            ? createElement(
                "button",
                {
                  type: "button",
                  key: "mark-read",
                  className: "ui-button ml-3",
                  onClick: () => onMarkRead(notification.id),
                },
                "Mark as read",
              )
            : null,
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
