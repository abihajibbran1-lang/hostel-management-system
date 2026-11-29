"use client";

import { fetchWithTimeout as fetch, apiFailureState, SESSION_EXPIRED_MESSAGE } from "../../shared/api/client-fetch.ts";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ComplaintViewItem } from "./complaint-view.ts";
import {
  WardenComplaintView,
  type WardenViewState,
} from "./warden-complaint-view.ts";

type ComplaintResponse = {
  data?: {
    complaint?: ComplaintViewItem;
    complaints?: ComplaintViewItem[];
    nextCursor?: string | null;
  };
  error?: { code?: string };
};

function getViewState(body: ComplaintResponse): WardenViewState {
  return apiFailureState(body.error?.code);
}

function getActionError(body: ComplaintResponse, fallback: string) {
  switch (body.error?.code) {
    case "AUTHENTICATION_FAILED":
      return SESSION_EXPIRED_MESSAGE;
    case "VALIDATION_ERROR":
      return "Check the submitted details and try again.";
    case "FORBIDDEN":
      return "You are not allowed to change this complaint.";
    case "NOT_FOUND":
      return "This complaint is no longer available.";
    default:
      return fallback;
  }
}

export function WardenComplaintQueue({ queue = "house" }: { queue?: "house" | "intake" }) {
  const [complaints, setComplaints] = useState<ComplaintViewItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [state, setState] = useState<WardenViewState>("loading");
  const [statusFilter, setStatusFilter] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState("");
  const [selected, setSelected] = useState<ComplaintViewItem | null>(null);
  const [detailState, setDetailState] = useState<WardenViewState>("idle");
  const [outcomeDraft, setOutcomeDraft] = useState("");
  const [reasonDraft, setReasonDraft] = useState("");
  const [urgencyTarget, setUrgencyTarget] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const listRequest = useRef(0);
  const detailRequest = useRef(0);

  const loadComplaints = useCallback(
    async (cursor?: string) => {
      const request = ++listRequest.current;
      setState("loading");

      try {
        const params = new URLSearchParams();
        params.set("queue", queue);
        if (statusFilter) {
          params.set("status", statusFilter);
        }
        if (urgencyFilter) {
          params.set("urgencyFlag", urgencyFilter);
        }
        if (cursor) {
          params.set("cursor", cursor);
        }
        const search = params.toString();

        const response = await fetch(`/api/warden/complaints${search ? `?${search}` : ""}`);
        const body = (await response.json()) as ComplaintResponse;
        if (request !== listRequest.current) return;

        if (!response.ok || !body.data?.complaints) {
          setState(getViewState(body));
          return;
        }

        setComplaints((existing) =>
          cursor ? [...existing, ...body.data!.complaints!] : body.data!.complaints!,
        );
        setNextCursor(body.data.nextCursor ?? null);
        setState("ready");
      } catch {
        if (request === listRequest.current) setState("network-error");
      }
    },
    [queue, statusFilter, urgencyFilter],
  );

  useEffect(() => {
    void loadComplaints();
    return () => { listRequest.current += 1; };
  }, [loadComplaints]);

  const loadDetail = useCallback(async (id: string) => {
    const request = ++detailRequest.current;
    setDetailState("loading");

    try {
      const response = await fetch(`/api/warden/complaints/${encodeURIComponent(id)}`);
      const body = (await response.json()) as ComplaintResponse;
      if (request !== detailRequest.current) return;

      if (!response.ok || !body.data?.complaint) {
        setDetailState(getViewState(body));
        return;
      }

      const complaint = body.data.complaint;
      setSelected(complaint);
      setOutcomeDraft("");
      setReasonDraft("");
      setUrgencyTarget(!complaint.urgencyFlag);
      setDetailState("ready");
    } catch {
      if (request === detailRequest.current) setDetailState("network-error");
    }
  }, []);

  useEffect(() => () => { detailRequest.current += 1; }, []);

  function selectComplaint(id: string) {
    setSelected(null);
    setDetailState("loading");
    setOutcomeDraft("");
    setReasonDraft("");
    setUrgencyTarget(false);
    setActionMessage(null);
    setActionError(null);
    void loadDetail(id);
  }

  function applyUpdatedComplaint(complaint: ComplaintViewItem, message: string) {
    setSelected(complaint);
    setOutcomeDraft("");
    setReasonDraft("");
    setUrgencyTarget(!complaint.urgencyFlag);
    setDetailState("ready");
    setActionMessage(message);
    setActionError(null);
    void loadComplaints();
  }

  async function runAction(
    url: string,
    method: "POST" | "PATCH",
    body: unknown,
    fallbackError: string,
    successMessage: string,
  ) {
    const selection = detailRequest.current;
    setBusy(true);
    setActionMessage(null);
    setActionError(null);

    try {
      const response = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const parsed = (await response.json()) as ComplaintResponse;

      if (!response.ok || !parsed.data?.complaint) {
        if (selection === detailRequest.current) setActionError(getActionError(parsed, fallbackError));
        return;
      }

      if (selection === detailRequest.current) applyUpdatedComplaint(parsed.data.complaint, successMessage);
      else void loadComplaints();
    } catch {
      if (selection === detailRequest.current) setActionError(fallbackError);
    } finally {
      setBusy(false);
    }
  }

  function startComplaint() {
    if (!selected) {
      return;
    }
    void runAction(
      `/api/warden/complaints/${selected.id}/start`,
      "POST",
      {},
      "The complaint could not be started. Please try again.",
      "Complaint started.",
    );
  }

  function resolveComplaint() {
    if (!selected) {
      return;
    }
    const outcome = outcomeDraft.trim();
    if (!outcome) {
      setActionError("Enter a resolution outcome.");
      return;
    }
    void runAction(
      `/api/warden/complaints/${selected.id}/resolve`,
      "POST",
      { outcome },
      "The complaint could not be resolved. Please try again.",
      "Complaint resolved.",
    );
  }

  function correctUrgency() {
    if (!selected) {
      return;
    }
    const reason = reasonDraft.trim();
    if (!reason) {
      setActionError("Enter a reason for the urgency change.");
      return;
    }
    void runAction(
      `/api/warden/complaints/${selected.id}/urgency`,
      "PATCH",
      { urgencyFlag: urgencyTarget, reason },
      "The urgency could not be corrected. Please try again.",
      "Urgency corrected.",
    );
  }

  return (
    <WardenComplaintView
      complaints={complaints}
      state={state}
      canLoadMore={state === "ready" && nextCursor !== null}
      statusFilter={statusFilter}
      urgencyFilter={urgencyFilter}
      onStatusFilterChange={setStatusFilter}
      onUrgencyFilterChange={setUrgencyFilter}
      onSelect={selectComplaint}
      onLoadMore={() => {
        if (nextCursor) {
          void loadComplaints(nextCursor);
        }
      }}
      selected={selected}
      detailState={detailState}
      outcomeDraft={outcomeDraft}
      reasonDraft={reasonDraft}
      urgencyTarget={urgencyTarget}
      actionMessage={actionMessage}
      actionError={actionError}
      busy={busy}
      onOutcomeChange={setOutcomeDraft}
      onReasonChange={setReasonDraft}
      onUrgencyTargetChange={setUrgencyTarget}
      onStart={startComplaint}
      onResolve={resolveComplaint}
      onCorrectUrgency={correctUrgency}
    />
  );
}
