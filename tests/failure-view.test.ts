import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PersonalScheduleView } from "../src/components/schedules/personal-schedule-view.ts";
import { ComplaintTrackingView } from "../src/components/complaints/complaint-view.ts";
import { NotificationInboxView } from "../src/components/notifications/notification-inbox-view.ts";

test("expired-session views offer sign-in and hide previously loaded private rows", () => {
  const views = [
    createElement(PersonalScheduleView, { schedules: [{ id: "private", title: "PRIVATE-ROW", description: null, startAt: "2026-11-29T10:00:00Z", endAt: "2026-11-29T11:00:00Z" }], state: "authentication-error", onEdit: () => {}, onRetry: () => {} }),
    createElement(ComplaintTrackingView, { complaints: [{ id: "private", category: "Water", roomNumber: "PRIVATE-ROW", description: "private", urgencyFlag: false, status: "Pending", outcome: null, submittedAt: "2026-11-29T10:00:00Z" }], state: "authentication-error", canLoadMore: false, confirmation: null, onLoadMore: () => {} }),
    createElement(NotificationInboxView, { notifications: [{ id: "private", type: "activity", title: "PRIVATE-ROW", message: "private", isRead: false, createdAt: "2026-11-29T10:00:00Z", readAt: null }], state: "authentication-error", canLoadMore: false, onLoadMore: () => {}, onMarkRead: () => {} }),
  ];
  for (const view of views) {
    const markup = renderToStaticMarkup(view);
    assert.match(markup, /role="alert"/); assert.match(markup, /href="\/login"/); assert.match(markup, /session has expired/);
    assert.doesNotMatch(markup, /PRIVATE-ROW/);
  }
});
