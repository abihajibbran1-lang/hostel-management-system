# S14 — Lost & Found Claims and Verification

**Status:** Testing | **Owner:** Ishmal | **Reviewer:** abihajibbran1-lang | **Priority:** P1 | **Estimate:** team to confirm

## Goal and traceability
FR-14 (claims/verification), BR-11, NFR-01; approved Lost & Found architecture.

Students submit ownership claims; Warden verifies and records return. Multiple claims may exist but only one may be approved/handed over. No direct student contact exchange.

## Dependencies and boundaries
- S13, S01. Verify merged contracts before implementation; use mocks only for isolated tests.
- Reuse centralized JWT/RBAC, Zod validation, standard API errors, one Prisma schema and owning module repository/service.
- Use local disposable PostgreSQL for integration testing until shared Supabase is approved. Do not apply or reset shared migrations without authorization.

## Workflows
1. Student opens eligible report and submits ownership claim description; server derives claimant identity.
2. Create Pending claim; claimant sees own claim only and Warden sees authorized verification queue.
3. Warden reviews evidence and approves or rejects using transaction that locks item and rechecks state; enforce one approved claim per item at DB level.
4. Approved claim moves item to Claimed under agreed workflow; Warden records actual handover and marks item Returned atomically.
5. Retain claim review actor/time and handover history; public listing never exposes contact details or claim evidence.

## Data / proposed endpoints
`lost_found_claims` (item_id, claimant_user_id, claim_description, status Pending/Approved/Rejected, reviewed_by, reviewed_at, handover_by, handover_at, timestamps); reuse S13 items. Proposed partial unique index on approved claim per item and transactional state checks. Proposed routes: POST /api/lost-found/items/:id/claims; GET /api/lost-found/claims/mine; GET /api/warden/lost-found/claims; POST /api/warden/lost-found/claims/:id/review; POST /api/warden/lost-found/claims/:id/handover. Services: submitClaim, reviewClaim, recordHandover.

All route/service names are proposals; reconcile with existing repository contracts before coding. Do not create parallel models or regenerate the migration baseline.

## Implementation checklist
- [x] Review PRD, architecture, ADRs, AGENTS.md and dependencies; record decisions for blocked criteria.
- [x] Review existing Prisma schema and migrations; propose additive changes in PR if needed.
- [x] Student opens eligible report and submits ownership claim description; server derives claimant identity.
- [x] Create Pending claim; claimant sees own claim only and Warden sees authorized verification queue.
- [x] Warden reviews evidence and approves or rejects using transaction that locks item and rechecks state; enforce one approved claim per item at DB level.
- [x] Approved claim moves item to Claimed under agreed workflow; Warden records actual handover and marks item Returned atomically.
- [x] Retain claim review actor/time and handover history; public listing never exposes contact details or claim evidence.
- [x] Implement role-specific UI, loading/empty/error states and server-side authorization.
- [x] Run unit, local PostgreSQL integration and end-to-end checks; document results.

## Acceptance criteria
- **AC14-01:** Student can submit a valid claim and view own claim status; cannot read other claim evidence or impersonate another claimant.
- **AC14-02:** Only authorized Warden can approve/reject or record handover; review actor/time persisted.
- **AC14-03:** Multiple pending claims are supported; concurrent approvals result in at most one approved claim.
- **AC14-04:** Handover requires approved claim; marks item Returned and records handover once in one transaction.
- **AC14-05:** Returned item cannot be handed over again or accept new claims; retry does not duplicate return.
- **AC14-06:** Public listing and other student responses mask finder/claimant contact information and claim evidence.
- **AC14-07:** Failed review/handover rolls back item and claim state together.

## Approved decisions

- A Student can submit one claim on an Open Found report they did not file. A retry with the same trimmed description returns the existing claim. Changed evidence for an existing claim returns a conflict. Claimed and Returned reports reject new claims. Closed reports remain hidden.
- A single designated Warden operates the hostel-wide queue. Configure the active Warden's user UUID in the server-side `LOST_FOUND_WARDEN_ID` field. Until an account is designated, claims can be submitted and remain pending for review.
- Students submit a private description of distinguishing details. The claimant and designated Warden can see the description. The Warden verifies ownership and records a decision. Approving a claim moves the item to Claimed and rejects competing pending claims in the same transaction, saving the Warden and time.
- Approval is final in S14. The designated Warden records actual handover for an approved claim to mark the item Returned. Handover records the actor and time and returns the same record on retry. S14 has no transition to Closed.

## Manual verification

1. Apply migrations to disposable local PostgreSQL. Provision three active Student fixtures (reporter and two claimants), one active designated Warden, and optionally a second Warden to check jurisdiction. Set `LOST_FOUND_WARDEN_ID` to the designated account's UUID and start `npm.cmd run dev`.
2. As the reporter, submit an Open Found report under **Lost & Found**. In the other two Student sessions, find the report, open details, submit different distinguishing evidence, and verify **My claims** shows only that Student's claim.
3. As the designated Warden, open **Lost & Found claims**, verify evidence and approve one claim. Confirm the other claim is Rejected and the report is Claimed. Record actual handover and confirm the report becomes Returned.
4. Refresh the Student sessions and check both outcomes without any exposure of the other Student's claim. Confirm a non-designated Warden cannot open the queue and a Returned report accepts no new claims.

Local PostgreSQL and Chrome verification do not require Supabase Storage. Shared deployment, configuration of the real Warden account, and reviewer and Coordinator sign-off remain pending.

## Test plan
Unit: role/state guards and claim validation. PostgreSQL: concurrent approvals, uniqueness, handover rollback and retries. E2E: report, claim, Warden review and return; privacy regression.

Use synthetic accounts and data; test direct API access as well as UI. Run existing regression suite and record exact commands/results. Mock-only tests do not satisfy PostgreSQL or storage integration criteria.

## Evidence and definition of done
- Record slice ID, owner, reviewer, branch, commit/PR, AI prompts and outputs, human review and revisions/rejections in workflow evidence log.
- Attach acceptance criterion results, screenshots or test logs, migration review and unresolved failures; redact credentials and personal data. Update group contribution log and slice register.
- Use signed-off commits and reviewed PR; merge only after required checks pass. No completion claim while mandatory acceptance criteria are blocked.
- Verify integration against shared Supabase when available; report NFR measurements and limitations rather than claiming compliance without evidence.
